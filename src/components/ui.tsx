import { t, useLang } from '../i18n';
import { Mascot, type Mood } from './Mascot';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';

/** Brand colour for packet placeholders, stable per brand. */
const HUES = ['#C8401E', '#4A2C1A', '#E86A10', '#3F7A2A', '#7B2CBF', '#0B6E99', '#B5179E', '#8C5A00'];
function hueFor(s: string) {
  let h = 0;
  for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return HUES[h % HUES.length];
}

/** Photos already loaded once this visit: they show at once, with no grey shimmer or fade. */
const seenPhotos = new Set<string>();

/** Product photo, or a mini packet with the brand on it when there is no photo. */
export function Thumb({ src, brand, name, className = '', vt }: { src: string | null | undefined; brand: string; name?: string; className?: string; vt?: string }) {
  // Kept per photo, so a reused card that gets a new photo starts fresh.
  const [loadedSrc, setLoadedSrc] = useState<string | null>(() => (src && seenPhotos.has(src) ? src : null));
  const [brokenSrc, setBrokenSrc] = useState<string | null>(null);
  const [instant] = useState(() => !!src && seenPhotos.has(src));
  const img = useRef<HTMLImageElement>(null);
  // From the browser's cache the photo can be ready before React hears about it.
  useLayoutEffect(() => {
    const el = img.current;
    if (src && el?.complete && el.naturalWidth > 0) { seenPhotos.add(src); setLoadedSrc(src); }
  }, [src]);
  if (src && brokenSrc !== src) {
    const loaded = loadedSrc === src;
    return (
      <div className={`thumb ${className} ${loaded ? (instant ? 'loaded instant' : 'loaded') : 'skeleton'}`} data-vt={vt}>
        <img ref={img} src={src} alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer" draggable={false}
          onLoad={() => { seenPhotos.add(src); setLoadedSrc(src); }} onError={() => setBrokenSrc(src)} />
      </div>
    );
  }
  const short = brand.replace(/\s*\(.*\)\s*/, '').trim();
  return (
    <div className={`thumb packet ${className}`} style={{ ['--pk' as string]: hueFor(short) }} aria-hidden="true" data-vt={vt}>
      {/* No photo: a little packet with the brand on it. The name is already printed next to it. */}
      <span className="pk-bowl">🍜</span>
      <b>{short}</b>
      {name && <small className="pk-name">{name.replace(/\s*\(.*\)\s*/, '')}</small>}
    </div>
  );
}

/** Score out of 100 as a coloured badge with a word, so the number means something at a glance. */
export function grade(score: number | null | undefined) {
  if (score == null) return { word: 'No score', tone: 'none' };
  if (score >= 75) return { word: 'Great', tone: 'great' };
  if (score >= 62) return { word: 'Good', tone: 'good' };
  if (score >= 48) return { word: 'OK', tone: 'ok' };
  return { word: 'Meh', tone: 'meh' };
}

/** Counts from 0 up to `to` over ~0.7s, after `delay` ms (skipped for reduced motion). */
export function useCountUp(to: number | null | undefined, run = true, delay = 0) {
  const [v, setV] = useState(run && to != null ? 0 : to ?? null);
  useEffect(() => {
    if (to == null || !run || matchMedia('(prefers-reduced-motion: reduce)').matches) { setV(to ?? null); return; }
    setV(0);
    let raf = 0; const t0 = performance.now() + delay;
    const step = (now: number) => {
      const k = Math.min(1, Math.max(0, (now - t0) / 700));
      setV(Math.round(to * (1 - Math.pow(1 - k, 3))));
      if (k < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [to, run, delay]);
  return v;
}

export function ScoreBadge({ score, size = 'md', animate = false }: { score: number | null | undefined; size?: 'sm' | 'md' | 'lg'; animate?: boolean }) {
  const g = grade(score);
  // The big ring on a noodle page waits for the page to finish sliding up, then counts up,
  // and the word ("Great", "Good"…) pops in once the number lands.
  const shown = useCountUp(score, animate, animate && size === 'lg' ? 260 : 0);
  const landed = animate && score != null && shown === score;
  return (
    <span className={`sbadge ${g.tone} ${size} ${size === 'lg' && score != null ? 'ring' : ''} ${animate && score != null ? 'counting' : ''} ${landed ? 'landed' : ''}`} title={t('Score {n} out of 100', { n: score ?? '–' })}
      style={size === 'lg' && score != null ? ({ ['--p' as string]: shown ?? 0 }) : undefined}>
      <b>{shown ?? '–'}</b>
      <small>{t(g.word)}</small>
    </span>
  );
}

/* ---------- Heat meter: 0 none … 5 extreme ---------- */
export const HEAT_LABELS = ['No heat', 'Mild', 'Medium', 'Hot', 'Very hot', 'Extreme'];

export function HeatMeter({ level, compact = false }: { level: number; compact?: boolean }) {
  const lv = Math.max(0, Math.min(5, level));
  return (
    <span className={`heat ${compact ? 'compact' : ''}`} role="img" aria-label={t('Heat {n} of 5: {x}', { n: lv, x: t(HEAT_LABELS[lv]) })}>
      <span className="heat-bars" aria-hidden="true">
        {[1, 2, 3, 4, 5].map((i) => <i key={i} className={i <= lv ? `on h${lv}` : ''} />)}
      </span>
      {lv >= 4 && <span className="heat-flame" aria-hidden="true">🔥</span>}
      {!compact && <b>{t(HEAT_LABELS[lv])}</b>}
    </span>
  );
}

/* ---------- Search hint that rolls through ideas, like the big delivery apps ---------- */
// Things people might type, in each language (search understands all of them).
const HINTS_BY_LANG: Record<string, string[]> = {
  en: ['Shin Ramyun', 'Buldak', 'Mi Goreng', 'cheesy ramen', 'tom yum', 'under $1', 'spicy', 'vegan'],
  zh: ['辛拉面', '火鸡面', '红烧牛肉面', '印尼捞面', '冬阴功', '芝士拉面', '一块钱以下', '螺蛳粉'],
  vi: ['Mì Hảo Hảo', 'Shin Ramyun', 'Mì Buldak', 'Mì Goreng', 'tôm chua cay', 'mì phô mai', 'dưới $1', 'cay'],
  ko: ['신라면', '불닭볶음면', '짜파게티', '미고랭', '똠얌', '치즈 라면', '$1 이하', '매운 라면'],
  ja: ['辛ラーメン', 'ブルダック', 'カップヌードル', 'ミーゴレン', 'トムヤム', 'チーズラーメン', '$1以下', '激辛'],
};

export function RollingHint({ lead }: { lead: string }) {
  const { lang } = useLang();
  const HINTS = HINTS_BY_LANG[lang] ?? HINTS_BY_LANG.en;
  const [i, setI] = useState(0);
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const id = window.setInterval(() => setI((x) => (x + 1) % HINTS.length), 2200);
    return () => window.clearInterval(id);
  }, []);
  return (
    <span className="roll-hint">
      <span>{lead}</span>
      <span className="roll-word-box"><span key={i} className="roll-word">{HINTS[i]}</span></span>
    </span>
  );
}

/** A friendly empty state: a little drawing, one line, and what to do next. */
export function EmptyState({ art, text, action, onAction, mood }: { art?: string; text: string; action?: string; onAction?: () => void; mood?: Mood }) {
  return (
    <div className="empty-state">
      {mood ? <Mascot mood={mood} size={88} /> : <span className="es-art" aria-hidden="true">{art}</span>}
      <p>{text}</p>
      {action && onAction && <button className="chip sm" onClick={onAction}>{action}</button>}
    </div>
  );
}

/* ---------- Loading cards: soft placeholders while something loads, so nothing flashes blank ---------- */
export function SkeletonCards({ n = 3, kind = 'row', label }: { n?: number; kind?: 'row' | 'tile' | 'block'; label?: string }) {
  return (
    <div className={`skel-list ${kind}`} role="status" aria-busy="true" aria-label={label ?? t('Loading')}>
      {Array.from({ length: n }, (_, i) => (
        <div key={i} className="skel-card" style={{ ['--i' as string]: i }}>
          {kind !== 'block' && <span className="skel skel-img" />}
          <span className="skel-lines"><span className="skel skel-line" /><span className="skel skel-line short" /></span>
        </div>
      ))}
    </div>
  );
}
