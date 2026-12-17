import selectors from './linkedin.selectors.json' with { type: 'json' };
import { abs, first, makePost, outermost, readText } from './common.js';

// LinkedIn activity ids are snowflakes: the top 41 bits are the creation time in ms. The DOM only shows "2h".
export function activityTime(id) {
  const ms = Number(BigInt(id) >> 22n);
  return ms > 1.2e12 && ms < 4e12 ? new Date(ms).toISOString() : null;
}

export const extractor = {
  siteId: 'linkedin',
  version: '1',
  findPostNodes: (root) => outermost([...root.querySelectorAll(selectors.postNode)]),
  parse(node) {
    const urn = node.getAttribute('data-urn') ?? '';
    const m = urn.match(/^urn:li:activity:(\d+)$/);
    if (!m) return null;
    const text = readText(first(node, selectors.text));
    const video = first(node, selectors.video);
    if (!text && !video && !first(node, selectors.image)) return null; // nothing hydrated yet
    const url = `https://www.linkedin.com/feed/update/${urn}/`;
    const authorLink = first(node, selectors.authorLink);
    return makePost(extractor, {
      native_id: m[1],
      author: readText(first(node, selectors.author)),
      author_url: abs(authorLink?.getAttribute('href'), node),
      text,
      media: [
        ...[...node.querySelectorAll(selectors.image)].map((i) => ({ type: 'image', url: abs(i.getAttribute('src'), node) })),
        ...(video ? [{ type: 'video', url: abs(video.getAttribute('poster'), node) ?? url }] : []),
      ].filter((x) => x.url),
      url,
      posted_at: activityTime(m[1]),
    });
  },
};
