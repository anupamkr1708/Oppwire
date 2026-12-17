import selectors from './x.selectors.json' with { type: 'json' };
import { abs, first, iso, makePost, outermost, readText } from './common.js';

export const extractor = {
  siteId: 'x',
  version: '1',
  findPostNodes: (root) => outermost([...root.querySelectorAll(selectors.postNode)]),
  parse(node) {
    // The first time match in DOM order belongs to the main tweet (a quoted tweet's comes later).
    const time = first(node, selectors.time);
    const link = time?.closest('a');
    const m = link?.getAttribute('href')?.match(/\/status\/(\d+)/);
    if (!m) return null; // promoted tweets and placeholders have no permalink
    const userEl = first(node, selectors.user);
    const profile = userEl?.querySelector('a[href^="/"]');
    return makePost(extractor, {
      native_id: m[1],
      author: readText(profile) || profile?.getAttribute('href')?.slice(1) || '',
      author_url: abs(profile?.getAttribute('href'), node),
      text: readText(first(node, selectors.text)),
      media: [
        ...[...node.querySelectorAll(selectors.image)].map((i) => ({ type: 'image', url: abs(i.getAttribute('src'), node) })),
        ...[...node.querySelectorAll(selectors.video)].map((v) => ({ type: 'video', url: abs(v.getAttribute('poster'), node) })),
      ].filter((x) => x.url),
      url: abs(link.getAttribute('href'), node),
      // Newer markup has no datetime attribute; the tweet id is a snowflake that carries the time.
      posted_at: iso(time.getAttribute('datetime') ?? Number(BigInt(m[1]) >> 22n) + 1288834974657),
    });
  },
};
