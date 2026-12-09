import { t } from '../i18n';
import { useEffect, useState } from 'react';

/** Brand colour for packet placeholders, stable per brand. */
const HUES = ['#D7261E', '#1B1A55', '#E86A10', '#1E7F4F', '#7B2CBF', '#0B6E99', '#B5179E', '#8C5A00'];
function hueFor(s: string) {
  let h = 0;
  for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return HUES[h % HUES.length];
}

/** Product photo, or a mini packet with the brand on it when there is no photo. */
export function Thumb({ src, brand, name, className = '' }: { src: string | null | undefined; brand: string; name?: string; className?: string }) {
  const [broken, setBroken] = useState(false);
  const [loaded, setLoaded] = useState(false);
  if (src && !broken) {
    return (
      <div className={`thumb ${className} ${loaded ? 'loaded' : 'skeleton'}`}>
        <img src={src} alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer" draggable={false}
          onLoad={() => setLoaded(true)} onError={() => setBroken(true)} />
      </div>
    );
  }
  const short = brand.replace(/\s*\(.*\)\s*/, '').trim();
  return (
    <div className={`thumb packet ${className}`} style={{ ['--pk' as string]: hueFor(short) }} aria-hidden="true">
      <b>{short}</b>
      {name && <small>{name.replace(/\s*\(.*\)\s*/, '')}</small>}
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

export function ScoreBadge({ score, size = 'md' }: { score: number | null | undefined; size?: 'sm' | 'md' | 'lg' }) {
  const g = grade(score);
  return (
    <span className={`sbadge ${g.tone} ${size}`} title={t('Score {n} out of 100', { n: score ?? '–' })}>
      <b>{score ?? '–'}</b>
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
      {!compact && <b>{t(HEAT_LABELS[lv])}</b>}
    </span>
  );
}

/* ---------- Search hint that rolls through ideas, like the big delivery apps ---------- */
const HINTS = ['Shin Ramyun', 'Buldak', 'Mi Goreng', 'cheesy ramen', 'tom yum', 'under $1', '짜장면', '红烧牛肉面', 'Mì Hảo Hảo', 'spicy'];

export function RollingHint({ lead }: { lead: string }) {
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
