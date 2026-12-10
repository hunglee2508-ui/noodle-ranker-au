import { t } from '../i18n';
import { dayId } from '../daily';
import { Mascot } from './Mascot';
import { play } from '../sound';
import { useEffect, useState } from 'react';

const KEY = 'noodle-open-streak-v1';
export interface Streak { last: string | null; count: number; best: number; days: string[] }

export const readStreak = (): Streak => { try { return { last: null, count: 0, best: 0, days: [], ...JSON.parse(localStorage.getItem(KEY) ?? '{}') }; } catch { return { last: null, count: 0, best: 0, days: [] }; } };

export const writeStreak = (s: Streak) => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* private mode */ } };

/** Of two copies (this phone, the account), keep the most recent; on the same day, the longer run. */
export function betterStreak(a: Streak | null | undefined, b: Streak | null | undefined): Streak | null {
  if (!a?.last) return b?.last ? b : null;
  if (!b?.last) return a;
  const win = a.last > b.last || (a.last === b.last && a.count >= b.count) ? a : b;
  return { ...win, best: Math.max(a.best, b.best, win.count), days: [...new Set([...a.days, ...b.days])].sort().slice(-14) };
}

/**
 * Record today's visit once. Returns the streak and whether this is the first open today
 * (so the popup shows once a day, not on every reload).
 */
export function recordOpen(): { s: Streak; firstToday: boolean } {
  const s = readStreak();
  const today = dayId();
  if (s.last === today) return { s, firstToday: false };
  const yesterday = dayId(Date.now() - 86400_000);
  const count = s.last === yesterday ? s.count + 1 : 1;
  const next: Streak = { last: today, count, best: Math.max(s.best, count), days: [...s.days.filter((d) => d >= dayId(Date.now() - 13 * 86400_000)), today] };
  try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* private mode */ }
  return { s: next, firstToday: true };
}

const MILESTONES: Record<number, string> = {
  3: 'Three days running. You\'re hooked.',
  7: 'A full week! Noodle legend.',
  14: 'Two weeks straight. Respect.',
  30: 'A whole month of noodles. Absolute unit.',
};

/** Daily "you're on a streak" popup, shown on the first open of each day. */
export function StreakPopup({ s, onClose, onPlay }: { s: Streak; onClose: () => void; onPlay: () => void }) {
  const [leaving, setLeaving] = useState(false);
  useEffect(() => { play('ding'); }, []);
  const close = (then?: () => void) => { setLeaving(true); window.setTimeout(() => { onClose(); then?.(); }, 180); };
  // This week, Monday to Sunday, in Sydney time.
  const now = new Date(new Date().toLocaleString('en-US', { timeZone: 'Australia/Sydney' }));
  const monday = new Date(now); monday.setDate(now.getDate() - ((now.getDay() + 6) % 7));
  const week = [...Array(7)].map((_, i) => {
    const d = new Date(monday); d.setDate(monday.getDate() + i);
    const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    return { iso, label: d.toLocaleDateString(undefined, { weekday: 'narrow' }), today: iso === s.last };
  });
  const msg = MILESTONES[s.count] ?? (s.count === 1 ? (s.best > 1 ? 'Fresh start. Come back tomorrow to keep it going.' : 'Day one! Open the app tomorrow to start a streak.') : 'Come back tomorrow to keep the fire going.');
  return (
    <div className={`streak-back ${leaving ? 'out' : ''}`} onClick={() => close()}>
      <div className="streak-pop" role="dialog" aria-label={t('Daily streak')} onClick={(e) => e.stopPropagation()}>
        <div className="streak-flame" aria-hidden="true">🔥</div>
        <Mascot mood={s.count >= 3 ? 'party' : 'happy'} size={64} className="streak-mascot" />
        <b className="streak-num">{s.count}</b>
        <span className="streak-word">{s.count === 1 ? t('day streak') : t('days in a row')}</span>
        <p>{t(msg)}</p>
        <ul className="streak-week" aria-label={t('This week')}>
          {week.map((d) => (
            <li key={d.iso} className={`${s.days.includes(d.iso) ? 'on' : ''} ${d.today ? 'today' : ''}`}>
              <i>{s.days.includes(d.iso) ? '🔥' : ''}</i><small>{d.label}</small>
            </li>
          ))}
        </ul>
        {s.best > s.count && <small className="streak-best">{t('Best: {n} days', { n: s.best })}</small>}
        <button className="fc-btn" onClick={() => close(onPlay)}>🎯 {t('Play today\'s Noodle-dle')}</button>
        <button className="linkish" onClick={() => close()}>{t('Later')}</button>
      </div>
    </div>
  );
}
