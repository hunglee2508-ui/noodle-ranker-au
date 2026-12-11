import { useEffect, useState, useSyncExternalStore } from 'react';
import { haptic } from '../haptics';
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
  haptic([200, 100, 200, 100, 400]);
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

/** Tips from people who eat a lot of noodles, on top of the pack's instructions. */
function proTip(n: ScoredNoodle): string | null {
  const id = n.id;
  if (/buldak/.test(id) && n.cook?.method === 'boil_drain') return 'Pro tip: drain but keep about 6-8 tbsp of water before adding the sauce, so it coats instead of clumping. A slice of cheese or a fried egg tames the heat.';
  if (/mi-goreng/.test(id)) return 'Pro tip: drain fully, mix the oils and sauces in the bowl first, then toss. A fried egg on top is the classic move.';
  if (/chapagetti|chapaguri/.test(id)) return 'Pro tip: leave about 8 tbsp of water before stirring in the powder. Mix with Neoguri for Ram-don (jjapaguri).';
  if (/shin|jin-ramen|neoguri|yeul/.test(id)) return 'Pro tip: crack an egg in for the last minute and add spring onion. Use a little less water for a richer soup.';
  if (n.cook?.method === 'boil_drain') return 'Pro tip: keep a few spoonfuls of the cooking water to loosen the sauce.';
  if (n.cook?.method === 'pour') return 'Pro tip: cover the cup with its lid or a plate while it soaks so it cooks evenly.';
  if (n.cook?.method === 'boil') return 'Pro tip: cook the noodles 30 seconds less than the pack says; they keep softening in the hot soup.';
  return null;
}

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
        {c.water_ml != null && <span><b>{c.water_ml} {t('ml')}</b><small>{t('water')}</small></span>}
        {c.minutes != null && <span><b>{c.minutes} {t('min')}</b><small>{t('cook time')}</small></span>}
      </div>
      {c.steps && <p className="cook-steps">{c.steps}</p>}
      {proTip(n) && <p className="cook-tip">💡 {t(proTip(n)!)}</p>}
      {c.minutes != null && (
        mine
          ? <button className="fc-btn wide ghost" onClick={stopTimer}>{t('Stop timer')}</button>
          : <button className="fc-btn wide" onClick={() => { haptic(10); startTimer(label, Math.round(c.minutes! * 60)); }}>⏱ {t('Start {m} min timer', { m: c.minutes })}</button>
      )}
      {c.water_ml != null && <small className="acct-hint">{t('Pack instructions. Water amounts can differ a little between countries.')}</small>}
    </section>
  );
}
