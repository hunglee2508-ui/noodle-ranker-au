import { useEffect, useMemo, useRef, useState } from 'react';
import feed from '../data/feed.json';

export interface Post { platform: 'instagram' | 'youtube'; url: string; code?: string; video_id?: string; published: string | null; tags: string[]; title?: string }

const posts = feed as Post[];

declare global { interface Window { instgrm?: { Embeds: { process: () => void } } } }

let igScript: Promise<void> | null = null;
function loadInstagram() {
  if (!igScript) {
    igScript = new Promise((resolve) => {
      const s = document.createElement('script');
      s.src = 'https://www.instagram.com/embed.js';
      s.async = true;
      s.onload = () => resolve();
      s.onerror = () => resolve();
      document.body.appendChild(s);
    });
  }
  return igScript;
}

const ago = (d: string | null) => {
  if (!d) return '';
  const days = Math.round((Date.now() - new Date(d + 'T00:00:00').getTime()) / 86400000);
  if (days <= 0) return 'today';
  if (days === 1) return 'yesterday';
  if (days < 14) return `${days} days ago`;
  if (days < 60) return `${Math.round(days / 7)} weeks ago`;
  return `${Math.round(days / 30)} months ago`;
};

/** One post that only loads its embed once it scrolls near the screen, then fades in. */
function PostCard({ p }: { p: Post }) {
  const ref = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setNear(true); io.disconnect(); } }, { rootMargin: '300px' });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  useEffect(() => {
    if (near && p.platform === 'instagram') loadInstagram().then(() => window.instgrm?.Embeds.process());
  }, [near, p.platform]);

  return (
    <div ref={ref} className={`reel ${near ? 'in' : ''}`}>
      <div className="reel-head">
        <span className="reel-src">{p.platform === 'instagram' ? 'Instagram' : 'YouTube'}</span>
        <span>{ago(p.published)}</span>
      </div>
      {near && p.platform === 'instagram' && (
        <blockquote className="instagram-media" data-instgrm-permalink={p.url} data-instgrm-version="14" style={{ margin: 0, width: '100%', minWidth: 0 }}>
          <a href={p.url} target="_blank" rel="noreferrer">View this post on Instagram</a>
        </blockquote>
      )}
      {near && p.platform === 'youtube' && p.video_id && (
        <iframe
          className="yt"
          src={`https://www.youtube-nocookie.com/embed/${p.video_id}`}
          title={p.title ?? 'YouTube video'}
          loading="lazy"
          allow="accelerometer; encrypted-media; gyroscope; picture-in-picture"
          allowFullScreen
        />
      )}
      {!near && <div className="reel-ph">🍜</div>}
    </div>
  );
}

/** Newest posts first for the given tags (any match). With no tags, the newest overall. */
export default function ReelsFeed({ tags, limit = 6, title = 'Fresh off Instagram' }: { tags: string[]; limit?: number; title?: string }) {
  const list = useMemo(() => {
    const want = tags.map((t) => t.toLowerCase());
    const pick = want.length ? posts.filter((p) => p.tags.some((t) => want.includes(t))) : posts;
    return [...pick].sort((a, b) => (b.published ?? '').localeCompare(a.published ?? '')).slice(0, limit);
  }, [tags, limit]);

  if (!list.length) return null;
  return (
    <section className="reels">
      <h3>{title}</h3>
      <p className="small">Newest first. Posts by other people, shown with Instagram's own embed.</p>
      <div className="reel-list">
        {list.map((p) => <PostCard key={p.url} p={p} />)}
      </div>
    </section>
  );
}
