import { t } from '../i18n';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { ScoredNoodle } from '../types';
import { syncWatch } from '../push';
import { useMe, resolvePick, badgesFor } from '../me';
import { products, searchPicks, type Pick } from '../picks';
import { resolveQueue, queued, setQueue, type QueuedScan } from '../scancache';
import { Thumb, ScoreBadge } from './ui';
import { reduceMotion } from '../motion';

/* ---------- Confetti when a new badge is earned ---------- */
const SEEN = 'noodle-badges-seen';

export function BadgeCelebration({ scored }: { scored: ScoredNoodle[] }) {
  const me = useMe();
  const got = useMemo(() => badgesFor(me.tried, scored).filter((b) => b.got), [me.tried, scored]);
  const [show, setShow] = useState<{ emoji: string; name: string } | null>(null);
  useEffect(() => {
    let seen: string[] | null = null;
    try { seen = JSON.parse(localStorage.getItem(SEEN) ?? 'null'); } catch { /* ignore */ }
    const ids = got.map((b) => b.id);
    if (seen == null) { try { localStorage.setItem(SEEN, JSON.stringify(ids)); } catch { /* ignore */ } return; }
    const fresh = got.find((b) => !seen!.includes(b.id));
    if (!fresh) return;
    try { localStorage.setItem(SEEN, JSON.stringify(ids)); } catch { /* ignore */ }
    setShow({ emoji: fresh.emoji, name: fresh.name });
    navigator.vibrate?.(60);
    const timer = window.setTimeout(() => setShow(null), 3200);
    return () => window.clearTimeout(timer);
  }, [got]);
  if (!show) return null;
  const colours = ['#D7261E', '#FFD23F', '#1E8E4E', '#0047A0', '#E86A10', '#B5179E'];
  return (
    <div className="celebrate" role="status" onClick={() => setShow(null)}>
      {!reduceMotion && Array.from({ length: 60 }, (_, i) => (
        <i key={i} style={{
          left: `${(i * 37) % 100}%`, background: colours[i % colours.length],
          animationDelay: `${(i % 12) * 60}ms`, animationDuration: `${1600 + (i % 7) * 180}ms`,
          transform: `rotate(${i * 29}deg)`,
        }} />
      ))}
      <div className="celebrate-card">
        <span>{show.emoji}</span>
        <small>{t('New badge')}</small>
        <b>{t(show.name)}</b>
      </div>
    </div>
  );
}

/* ---------- Deal alerts: phone notification when a saved noodle is on special ---------- */
export function DealAlerts({ specialIds, updated }: { specialIds: Set<string>; updated: string | null }) {
  const me = useMe();
  const ran = useRef(false);
  const watchKey = me.alerts ? [...me.favs, ...me.list].join('|') : '';
  useEffect(() => {
    if (!watchKey) return;
    const id = window.setTimeout(() => syncWatch(watchKey.split('|')), 2000);
    return () => window.clearTimeout(id);
  }, [watchKey]);
  useEffect(() => {
    if (!me.alerts || ran.current || !('Notification' in window) || Notification.permission !== 'granted') return;
    const week = updated ?? new Date().toISOString().slice(0, 10);
    const hits: { tag: string; title: string }[] = [];
    for (const k of me.favs) {
      let on = false, title = '';
      if (k.startsWith('r-') && specialIds.has(k.slice(2))) { on = true; }
      const p = !k.startsWith('r-') ? products.find((x) => x.id === k.slice(2)) : null;
      if (p && p.offers.some((o) => o.on_special && o.in_stock !== false)) on = true;
      if (!on) continue;
      title = p ? `${p.brand} ${p.name}` : k.slice(2).replace(/-/g, ' ');
      const tag = `${k}@${week}`;
      if (!me.alerted.includes(tag)) hits.push({ tag, title });
    }
    if (!specialIds.size && !hits.length) return;
    ran.current = true;
    if (!hits.length) return;
    const body = hits.length === 1 ? t('{x} is on special this week.', { x: hits[0].title }) : t('{n} of your saved noodles are on special: {x}', { n: hits.length, x: `${hits.slice(0, 3).map((h) => h.title).join(', ')}${hits.length > 3 ? '…' : ''}` });
    navigator.serviceWorker?.getRegistration().then((reg) => {
      const opts = { body, icon: './icons/icon-192.png', badge: './icons/icon-192.png', tag: 'noodle-deals' };
      if (reg) return reg.showNotification(`🍜 ${t('Noodle deal')}`, opts);
      new Notification(`🍜 ${t('Noodle deal')}`, opts);
    }).catch(() => {});
    me.markAlerted(hits.map((h) => h.tag));
  }, [me, specialIds, updated]);
  return null;
}

/* ---------- Compare two noodles side by side ---------- */
export function CompareTray({ scored, onOpenRanked }: { scored: ScoredNoodle[]; onOpenRanked: (id: string) => void }) {
  const me = useMe();
  const [open, setOpen] = useState(false);
  const picks = me.compare.map((k) => resolvePick(k, scored)).filter((p): p is NonNullable<typeof p> => !!p);
  if (!picks.length) return null;
  const nOf = (key: string) => (key.startsWith('r-') ? scored.find((n) => n.id === key.slice(2)) ?? null : null);
  const money = (x: number | null | undefined) => (x == null ? '–' : `$${x.toFixed(2)}`);
  const rows: [string, (k: string) => string | number | null | undefined, 'low' | 'high' | null][] = [
    ['Score', (k) => nOf(k)?.scores.overall ?? picks.find((p) => p.key === k)?.score, 'high'],
    ['Taste', (k) => nOf(k)?.scores.taste, 'high'],
    ['Value', (k) => nOf(k)?.scores.value, 'high'],
    ['Health', (k) => nOf(k)?.scores.health, 'high'],
    ['Per pack', (k) => nOf(k)?.scores.unitPrice ?? picks.find((p) => p.key === k)?.price, 'low'],
    ['Per 100 g', (k) => nOf(k)?.scores.pricePer100g, 'low'],
    ['Energy kJ', (k) => nOf(k)?.nutrition_per_pack.energy_kj, null],
    ['Protein g', (k) => nOf(k)?.nutrition_per_pack.protein_g, 'high'],
    ['Fat g', (k) => nOf(k)?.nutrition_per_pack.fat_g, 'low'],
    ['Sodium mg', (k) => nOf(k)?.nutrition_per_pack.sodium_mg, 'low'],
    ['Spice', (k) => { const n = nOf(k); return n ? `${n.spice}/5` : null; }, null],
    ['Cheapest at', (k) => nOf(k)?.scores.cheapestAt ?? picks.find((p) => p.key === k)?.store, null],
  ];
  const fmt = (label: string, v: unknown) => (v == null || v === '' ? '–' : typeof v === 'number' ? (/Per/.test(label) ? money(v) : String(Math.round(v * 10) / 10)) : String(v));
  return (
    <>
      <button className="compare-tray" onClick={() => (picks.length === 2 ? setOpen(true) : undefined)}>
        <span className="ct-thumbs">{picks.map((p) => <Thumb key={p.key} src={p.image} brand={p.brand} className="ct-thumb" />)}</span>
        <b>{picks.length === 2 ? t('Compare these two') : t('Pick one more to compare')}</b>
        <span className="ct-x" role="button" aria-label={t('Clear compare')} onClick={(e) => { e.stopPropagation(); me.clearCompare(); }}>×</span>
      </button>
      {open && picks.length === 2 && (
        <div className="sheet-backdrop" onClick={() => setOpen(false)}>
          <div className="sheet compare-sheet" onClick={(e) => e.stopPropagation()}>
            <button className="close" onClick={() => setOpen(false)} aria-label={t('Close')}>×</button>
            <h2>{t('Head to head')}</h2>
            <div className="cmp-head">
              {picks.map((p) => (
                <button key={p.key} onClick={() => { if (p.rankedId) { setOpen(false); onOpenRanked(p.rankedId); } }}>
                  <Thumb src={p.image} brand={p.brand} name={p.name} className="cmp-thumb" />
                  <small>{p.brand}</small><b>{p.name}</b>
                  <ScoreBadge score={nOf(p.key)?.scores.overall ?? p.score} size="sm" />
                </button>
              ))}
            </div>
            <table className="cmp">
              <tbody>
                {rows.map(([label, get, better]) => {
                  const [a, b] = picks.map((p) => get(p.key));
                  const win = better && typeof a === 'number' && typeof b === 'number' && a !== b
                    ? ((better === 'high') === (a > b) ? 0 : 1) : -1;
                  if (a == null && b == null) return null;
                  return (
                    <tr key={label}>
                      <td className={win === 0 ? 'win' : ''}>{fmt(label, a)}</td>
                      <th>{t(label)}</th>
                      <td className={win === 1 ? 'win' : ''}>{fmt(label, b)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            <button className="chip" onClick={() => { me.clearCompare(); setOpen(false); }}>{t('Clear compare')}</button>
          </div>
        </div>
      )}
    </>
  );
}

/* ---------- Scans made with no signal, looked up once back online ---------- */
export function OfflineScans({ scored, onOpen }: { scored: ScoredNoodle[]; onOpen: (p: Pick) => void }) {
  const [items, setItems] = useState<QueuedScan[]>([]);
  useEffect(() => {
    const run = () => resolveQueue().then((q) => setItems(q.filter((x) => x.name !== undefined)));
    run();
    window.addEventListener('online', run);
    return () => window.removeEventListener('online', run);
  }, []);
  if (!items.length) return null;
  const clear = () => { setQueue(queued().filter((x) => x.name === undefined)); setItems([]); };
  return (
    <div className="offline-scans" role="status">
      <b>📶 {t('Back online. Your saved scans:')}</b>
      <ul>
        {items.map((s) => {
          const p = s.name ? searchPicks(s.name, scored, 1)[0] : null;
          return (
            <li key={s.code}>
              {p ? <button className="linkish" onClick={() => { onOpen(p); clear(); }}>{p.brand} {p.name}</button>
                : <span>{s.name ?? t('Barcode {x} not found', { x: s.code })}</span>}
            </li>
          );
        })}
      </ul>
      <button className="install-x" onClick={clear} aria-label={t('Close')}>×</button>
    </div>
  );
}
