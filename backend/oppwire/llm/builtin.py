"""In-house classifier. Always runs first; cheap, offline, deterministic. The LLM only sees what it is unsure about
or what looks important (see worker gating)."""
from __future__ import annotations

import logging
import re
from datetime import UTC, datetime

from ..schemas import ClassificationOut
from .base import PostView, UserPrefs

log = logging.getLogger("oppwire.llm.builtin")

_RX = {
    "opportunity": r"\b(hiring|we.re hiring|job opening|open role|apply (now|by|today)|internship|scholarship|fellowship|grant|bounty|"
                   r"call for (papers|speakers|proposals|submissions)|cfp|hackathon|accelerator|funding|seeking (a|an) )\b",
    "event": r"\b(webinar|meetup|conference|workshop|livestream|live stream|join us|rsvp|register|summit|keynote|ama|office hours)\b",
    "concept": r"\b(how to|deep dive|explained|tutorial|lessons?|a thread|new paper|research shows|introducing|technique|mental model|guide to)\b",
    "news": r"\b(announced?|announces|launch(es|ed)?|releases?d?|raises?|raised|acquires?|acquired|breaking|series [a-d]|now available|shipped)\b",
}
_NOISE = r"\b(giveaway|follow (me|for)|like and subscribe|dm me|use code|% off|promo|sponsored|swipe up|click here)\b"
_URGENT = r"\b(deadline|apply by|closes|closing|last day|limited (seats|spots)|ends (today|tomorrow)|today only|expires)\b"
_ISO_DATE = re.compile(r"\b(\d{4}-\d{2}-\d{2})\b")  # shortcut: only ISO dates; natural-language dates are left to the LLM
BASE_PRIORITY = {"opportunity": 3, "event": 3, "news": 2, "concept": 2, "noise": 1}


def classify_builtin(post: PostView, prefs: UserPrefs, learned: tuple[str, float] | None = None) -> ClassificationOut:
    """`learned` is (category, probability) from the local model. Promos, avoided words and near-empty posts stay noise."""
    text = post.text.lower()
    hits = {c: len(re.findall(rx, text)) for c, rx in _RX.items()}
    noisy = bool(re.search(_NOISE, text))
    avoided = any(a.lower() in text for a in prefs.avoid if a.strip())

    best = max(hits, key=hits.get)
    hard = len(text.strip()) < 15 or noisy or avoided
    if hard:
        category = "noise"
    elif learned:
        category = learned[0]
    else:
        category = best if hits[best] else "noise"

    if learned and not hard:
        confidence = learned[1]
    elif category == "noise":
        confidence = 0.8 if (noisy or avoided) else (0.5 if len(text.strip()) < 15 else 0.3)  # no signal = unsure, let the LLM look
    else:
        confidence = min(0.9, 0.4 + 0.15 * hits[best])

    if category == "noise":
        priority = 1
    else:
        priority = BASE_PRIORITY[category]
        if re.search(_URGENT, text):
            priority += 1
        if any(i.lower() in text for i in prefs.interests if i.strip()):
            priority += 1
    deadline = None
    if m := _ISO_DATE.search(post.text):
        try:
            deadline = datetime.fromisoformat(m.group(1)).replace(tzinfo=UTC)
        except ValueError:
            log.debug("ignoring unparseable date %r in post %s", m.group(1), post.id)  # no deadline, the LLM may still find one
    tags = [i.lower() for i in prefs.interests if i.strip() and i.lower() in text][:5]
    summary = re.sub(r"\s+", " ", post.text).strip()[:200]
    return ClassificationOut(id=post.id, summary=summary, category=category, priority=min(priority, 5),
                             deadline=deadline, tags=tags, confidence=round(confidence, 2))
