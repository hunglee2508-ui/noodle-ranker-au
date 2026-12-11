import { t } from '../i18n';
import { GameIcon } from './GameIcons';
import { haptic } from '../haptics';
import { dayId, addDays } from '../daily';
import { weekId } from '../week';
import { normalize, bump, alive, mergeStreaks, type Streak } from '../streak';
import { Mascot } from './Mascot';
import { play } from '../sound';
import { useEffect, useState } from 'react';

const KEY = 'noodle-open-streak-v1';
export type { Streak };

export const readStreak = (): Streak => { try { return normalize(JSON.parse(localStorage.getItem(KEY) ?? '{}')); } catch { return normalize(null); } };

export const writeStreak = (s: Streak) => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* private mode */ } };

/** Of two copies (this phone, the account), join them into one streak. */
export const betterStreak = mergeStreaks;

/**
 * Record today's visit once. Returns the streak and whether this is the first open today
 * (so the popup shows once a day, not on every reload).
 */
export function recordOpen(): { s: Streak; firstToday: boolean } {
  const r = bump(readStreak());
  if (r.firstToday) writeStreak(r.s);
  return r;
}

/** This week, Monday to Sunday, in Sydney time. */
function thisWeek() {
  const today = dayId();
  const monday = weekId();
  return [...Array(7)].map((_, i) => {
    const iso = addDays(monday, i);
    const label = new Date(`${iso}T12:00:00Z`).toLocaleDateString(undefined, { weekday: 'narrow', timeZone: 'UTC' });
    return { iso, label, today: iso === today };
  });
}

/** Streak as it stands now: still alive if you opened today or yesterday. */
export const currentStreak = (s = readStreak()) => alive(s);

const GOALS = [3, 7, 14, 30, 50, 100];

/** Small 🔥 count for headers; tap to see the streak. */
export function StreakChip({ className = '' }: { className?: string }) {
  const s = currentStreak();
  return (
    <button className={`streak-chip ${s.count >= 3 ? 'hot' : ''} ${className}`} aria-label={t('{n}-day streak', { n: s.count })}
      onClick={() => { haptic(8); window.dispatchEvent(new Event('noodle-show-streak')); }}>
      <span className="sc-flame" aria-hidden="true">🔥</span><b>{s.count}</b>
    </button>
  );
}

/** Big streak card for the Me tab: count, this week, best, and the next goal. */
export function StreakCard() {
  const s = currentStreak();
  const week = thisWeek();
  const goal = GOALS.find((g) => g > s.count) ?? s.count + 50;
  const prev = [...GOALS].reverse().find((g) => g <= s.count) ?? 0;
  return (
    <section className="streak-card" onClick={() => window.dispatchEvent(new Event('noodle-show-streak'))}>
      <div className="stc-top">
        <span className="stc-flame" aria-hidden="true">🔥</span>
        <div><b>{s.count}</b><small>{s.count === 1 ? t('day streak') : t('days in a row')}</small></div>
        <Mascot mood={s.count >= 3 ? 'party' : s.count === 0 ? 'sleepy' : 'happy'} size={58} />
      </div>
      <ul className="streak-week">
        {week.map((d) => (
          <li key={d.iso} className={`${s.days.includes(d.iso) ? 'on' : ''} ${d.today ? 'today' : ''}`}>
            <i>{s.days.includes(d.iso) ? '🔥' : ''}</i><small>{d.label}</small>
          </li>
        ))}
      </ul>
      <div className="stc-goal">
        <span>{goal - s.count === 1 ? t('1 more day to a {m}-day streak', { m: goal }) : t('{n} more days to a {m}-day streak', { n: goal - s.count, m: goal })}</span>
        <span className="stc-bar"><i style={{ width: `${Math.round(((s.count - prev) / Math.max(1, goal - prev)) * 100)}%` }} /></span>
      </div>
      <small className="stc-best">{Math.max(s.best, s.count) === 1 ? t('Best: 1 day') : t('Best: {n} days', { n: Math.max(s.best, s.count) })} · {t('Open the app once a day to keep it going.')}</small>
    </section>
  );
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
  const week = thisWeek();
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
        {s.best > s.count && <small className="streak-best">{s.best === 1 ? t('Best: 1 day') : t('Best: {n} days', { n: s.best })}</small>}
        <button className="fc-btn" onClick={() => close(onPlay)}><GameIcon game="dle" />{t('Play today\'s Noodle-dle')}</button>
        <button className="linkish" onClick={() => close()}>{t('Later')}</button>
      </div>
    </div>
  );
}
