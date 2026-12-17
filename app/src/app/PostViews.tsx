import { useStore } from '../data/store';
import { cardProps, feedRow } from '../data/view';
import type { Post } from '../data/types';
import { FeedTable, PostCard } from '../ui';
import { usePostActions } from './actions';
import { useSelection } from './selection';

export function PostCards({ posts, isCompact: compact }: { posts: Post[]; isCompact?: boolean }) {
  const { flags, setFlag } = useStore();
  const sel = useSelection();
  const act = usePostActions();
  return (
    <div className="stack">
      {posts.map((p) => (
        <PostCard
          key={p.id} {...cardProps(p, flags[p.id])} isCompact={compact} state={sel.selectedId === p.id ? 'selected' : 'default'}
          onSelect={() => { sel.select(p.id, true); setFlag(p.id, { seen: true }); }}
          onOpen={() => act.open(p)} onSave={() => act.save(p)} onDismiss={() => act.dismiss(p)} onDone={() => act.done(p)}
        />
      ))}
    </div>
  );
}

export function PostTable({ posts }: { posts: Post[] }) {
  const { flags, setFlag } = useStore();
  const sel = useSelection();
  return (
    <FeedTable
      rows={posts.map((p) => feedRow(p, flags[p.id]))}
      selectedIndex={posts.findIndex((p) => p.id === sel.selectedId)}
      onSelect={(i) => { sel.select(posts[i].id, true); setFlag(posts[i].id, { seen: true }); }}
    />
  );
}
