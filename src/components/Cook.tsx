import { useEffect, useState, useSyncExternalStore } from 'react';
import { t } from '../i18n';
import type { ScoredNoodle } from '../types';

/* ---------- One shared noodle timer that keeps running when you close the sheet ---------- */
interface Timer { label: string; ends: number; total: number }
let timer: Timer | null = null;
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());
const subscribe = (f: () => void) => { subs.add(f); return () => subs.delete(f); };
const snap = () => timer;

let ticker: number | null = null;
function startTimer(label: string, seconds: number) {
  timer = { label, ends: Date.now() + seconds * 1000, total: seconds };
  if ('Notification' in window && Notification.permission === 'default') Notification.requestPermission().catch(() => {});
  if (ticker) window.clearInterval(ticker);
  ticker = window.setInterval(() => {
    if (timer && Date.now() >= timer.ends) { ding(timer.label); stopTimer(); }
    emit();
  }, 500);
  emit();
}
function stopTimer() {
  timer = null;
  if (ticker) { window.clearInterval(ticker); ticker = null; }
  emit();
}

/** Beep, buzz and (if allowed) a notification: noodles are ready. */
function ding(label: string) {
  navigator.vibrate?.([200, 100, 200, 100, 400]);
  try {
    const ctx = new AudioContext();
    [0, 0.25, 0.5].forEach((at) => {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.frequency.value = 880; o.connect(g); g.connect(ctx.destination);
      g.gain.setValueAtTime(0.25, ctx.currentTime + at); g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + at + 0.2);
      o.start(ctx.currentTime + at); o.stop(ctx.currentTime + at + 0.22);
    });
  } catch { /* no audio */ }
  if ('Notification' in window && Notification.permission === 'granted') {
    navigator.serviceWorker?.getRegistration().then((reg) => {
      const opts = { body: t('{x} is ready. Eat!', { x: label }), icon: '/icons/icon-192.png', tag: 'noodle-timer' };
      if (reg) reg.showNotification(t('🍜 Noodles ready'), opts); else new Notification(t('🍜 Noodles ready'), opts);
    }).catch(() => {});
  }
}

const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.max(0, Math.floor(s % 60))).padStart(2, '0')}`;

/** Floating pill while a timer runs, on every screen. */
export function FloatingTimer() {
  const tm = useSyncExternalStore(subscribe, snap);
  const [, force] = useState(0);
  useEffect(() => { if (!tm) return; const i = window.setInterval(() => force((x) => x + 1), 500); return () => window.clearInterval(i); }, [tm]);
  if (!tm) return null;
  const left = Math.max(0, (tm.ends - Date.now()) / 1000);
  return (
    <div className="float-timer" role="timer" aria-live="off">
      <svg viewBox="0 0 36 36" aria-hidden="true"><circle cx="18" cy="18" r="15" /><circle cx="18" cy="18" r="15" className="prog" style={{ strokeDashoffset: `${94.2 * (left / tm.total)}` }} /></svg>
      <span><b>{mmss(Math.ceil(left))}</b><small>{tm.label}</small></span>
      <button onClick={stopTimer} aria-label={t('Stop timer')}>×</button>
    </div>
  );
}

const METHOD: Record<string, [string, string]> = {
  boil: ['🍲', 'Boil'],
  boil_drain: ['🥢', 'Boil, drain, mix'],
  pour: ['☕', 'Pour boiling water'],
  microwave: ['📦', 'Microwave'],
  none: ['🍿', 'No cooking'],
};

/** How to cook it, straight from the pack, with a one-tap timer. */
export function CookCard({ n }: { n: ScoredNoodle }) {
  const tm = useSyncExternalStore(subscribe, snap);
  const c = n.cook;
  if (!c) return null;
  const [emoji, how] = METHOD[c.method] ?? METHOD.boil;
  const label = n.name.replace(/\s*\([^)]*[一-鿿][^)]*\)/, '');
  const mine = tm?.label === label;
  return (
    <section className="cook">
      <h4>{t('How to cook it')}</h4>
      <div className="cook-facts">
        <span><b>{emoji}</b><small>{t(how)}</small></span>
        {c.water_ml != null && <span><b>{c.water_ml} ml</b><small>{t('water')}</small></span>}
        {c.minutes != null && <span><b>{c.minutes} min</b><small>{t('cook time')}</small></span>}
      </div>
      {c.steps && <p className="cook-steps">{c.steps}</p>}
      {c.minutes != null && (
        mine
          ? <button className="fc-btn wide ghost" onClick={stopTimer}>{t('Stop timer')}</button>
          : <button className="fc-btn wide" onClick={() => { navigator.vibrate?.(10); startTimer(label, Math.round(c.minutes! * 60)); }}>⏱ {t('Start {m} min timer', { m: c.minutes })}</button>
      )}
      {c.water_ml != null && <small className="acct-hint">{t('Pack instructions. Water amounts can differ a little between countries.')}</small>}
    </section>
  );
}
