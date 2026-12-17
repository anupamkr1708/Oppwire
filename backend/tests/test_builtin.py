import pytest

from oppwire.llm.base import PostView, UserPrefs
from oppwire.llm.builtin import classify_builtin


def c(text, **prefs):
    return classify_builtin(PostView(id="1", source="x", text=text), UserPrefs(**prefs))


@pytest.mark.parametrize("text,cat", [
    ("We're hiring! Apply now for our internship program", "opportunity"),
    ("Join us for our webinar, register today", "event"),
    ("A deep dive: how to reason about lifetimes, explained", "concept"),
    ("Acme announced a new release", "news"),
    ("lol", "noise"),
])
def test_categories(text, cat):
    assert c(text).category == cat


def test_noise_markers_override_other_signals():
    r = c("GIVEAWAY: we're hiring! follow me, use code X")
    assert (r.category, r.priority) == ("noise", 1) and r.confidence >= 0.8


def test_no_signal_is_low_confidence_so_the_llm_gets_a_look():
    assert c("good morning everyone, nice weather today").confidence < 0.6


def test_urgency_and_interests_raise_priority_and_it_is_capped():
    base = c("We're hiring a Rust engineer").priority
    assert c("We're hiring a Rust engineer. Apply by Friday, deadline soon").priority == base + 1
    assert c("We're hiring a Rust engineer", interests=["rust"]).priority == base + 1
    assert c("Hiring! deadline! apply by friday! rust", interests=["rust"]).priority <= 5


def test_avoid_list_forces_noise():
    assert c("We're hiring a crypto trader", avoid=["crypto"]).category == "noise"


def test_iso_deadline_extracted():
    d = c("Hackathon, register by 2026-03-01").deadline
    assert (d.year, d.month, d.day) == (2026, 3, 1) and d.tzinfo is not None


def test_output_satisfies_the_shared_contract():
    r = c(f'{"x" * 5000} hiring')
    assert len(r.summary) <= 500 and 0 <= r.confidence <= 1 and 1 <= r.priority <= 5
