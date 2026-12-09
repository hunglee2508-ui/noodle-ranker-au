import { t } from '../i18n';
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
  if (days <= 0) return t('today');
  if (days === 1) return t('yesterday');
  if (days < 14) return t('{n} days ago', { n: days });
  if (days < 60) return t('{n} weeks ago', { n: Math.round(days / 7) });
  return t('{n} months ago', { n: Math.round(days / 30) });
};

/** One post that only loads its embed once it scrolls near the screen, then fades in. */
function PostCard({ p, onBroken }: { p: Post; onBroken: () => void }) {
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
    if (!near || p.platform !== 'instagram') return;
    loadInstagram().then(() => window.instgrm?.Embeds.process());
    // Deleted or private posts render as a tiny "unavailable" box: drop those.
    const timer = window.setTimeout(() => {
      const f = ref.current?.querySelector('iframe');
      if (!f || f.offsetHeight < 260) onBroken();
    }, 7000);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [near, p.platform]);

  return (
    <div ref={ref} className={`reel ${near ? 'in' : ''}`}>
      <div className="reel-head">
        <span className="reel-src">{p.platform === 'instagram' ? 'Instagram' : 'YouTube'}</span>
        <span>{ago(p.published)}</span>
      </div>
      {near && p.platform === 'instagram' && (
        <blockquote className="instagram-media" data-instgrm-permalink={p.url} data-instgrm-version="14" style={{ margin: 0, width: '100%', minWidth: 0 }}>
          <a href={p.url} target="_blank" rel="noreferrer">{t('View this post on Instagram')}</a>
        </blockquote>
      )}
      {near && p.platform === 'youtube' && p.video_id && (
        <iframe
          className="yt"
          src={`https://www.youtube-nocookie.com/embed/${p.video_id}`}
          title={p.title ?? t('YouTube video')}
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
export default function ReelsFeed({ tags, limit = 6, title }: { tags: string[]; limit?: number; title?: string }) {
  const list = useMemo(() => {
    // Posts matching more of the picked tags (country + preset) come first; newest first within that.
    const want = [...new Set(tags.map((tag) => tag.toLowerCase()))];
    const hits = (p: Post) => p.tags.filter((tag) => want.includes(tag)).length;
    const pick = want.length ? posts.filter((p) => hits(p) > 0) : posts;
    return [...pick]
      .sort((a, b) => hits(b) - hits(a) || (b.published ?? '').localeCompare(a.published ?? ''))
      .slice(0, limit + 4); // a few spares in case some posts no longer load
  }, [tags, limit]);

  const [broken, setBroken] = useState<Set<string>>(new Set());
  const visible = list.filter((p) => !broken.has(p.url)).slice(0, limit);
  // Folded by default: Instagram embeds load slowly and often show as bare links.
  const [open, setOpen] = useState(false);
  if (!visible.length) return null;
  if (!open) {
    return (
      <button className="reels-cta" onClick={() => setOpen(true)}>
        <span aria-hidden="true">🎬</span>
        <span><b>{title ?? t('Fresh off Instagram')}</b><small>{t('{n} noodle reels and posts on Instagram', { n: visible.length })}</small></span>
        <em aria-hidden="true">›</em>
      </button>
    );
  }
  return (
    <section className="reels">
      <h3>{title ?? t('Fresh off Instagram')}</h3>
      <p className="small">{t("Best matches first, then newest. Posts by other people, shown with Instagram's own embed.")}</p>
      <div className="reel-list">
        {visible.map((p) => <PostCard key={p.url} p={p} onBroken={() => setBroken((b) => new Set(b).add(p.url))} />)}
      </div>
    </section>
  );
}
