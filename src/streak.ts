// Daily open streak: the logic only (no UI), so the app, the account sync and the tests share it.
import { dayId, addDays, daysBetween } from './daily';

export interface Streak { last: string | null; count: number; best: number; days: string[] }

export const EMPTY_STREAK: Streak = { last: null, count: 0, best: 0, days: [] };
const KEEP_DAYS = 14;
const isDay = (d: unknown): d is string => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d);

/**
 * Tidy a saved streak and make the count agree with the days we kept: if the day list shows
 * an unbroken run ending on `last` that is longer than `count`, the count was cut short (for
 * example by an older version merging two copies badly), so put it back.
 */
export function normalize(raw: Partial<Streak> | null | undefined): Streak {
  const last = isDay(raw?.last) ? raw.last : null;
  const days = [...new Set((Array.isArray(raw?.days) ? raw.days : []).filter(isDay))].sort();
  if (!last) return { ...EMPTY_STREAK, best: Math.max(0, Number(raw?.best) || 0), days: days.slice(-KEEP_DAYS) };
  if (!days.includes(last)) days.push(last);
  let run = 1;
  while (days.includes(addDays(last, -run))) run++;
  const count = Math.max(1, Number(raw?.count) || 0, run);
  const kept = days.filter((d) => d <= last && d > addDays(last, -KEEP_DAYS)).sort();
  return { last, count, best: Math.max(Number(raw?.best) || 0, count), days: kept };
}

/** Count today's visit. Same day: unchanged. The day after `last`: one more. A gap: back to 1. */
export function bump(raw: Partial<Streak> | null | undefined, today = dayId()): { s: Streak; firstToday: boolean } {
  const s = normalize(raw);
  if (s.last === today) return { s, firstToday: false };
  if (s.last && s.last > today) return { s, firstToday: false }; // clock went backwards: leave it alone
  const count = s.last === addDays(today, -1) ? s.count + 1 : 1;
  return { s: normalize({ last: today, count, best: Math.max(s.best, count), days: [...s.days, today] }), firstToday: true };
}

/** Streak as it stands now: still alive if you opened today or yesterday, otherwise 0. */
export function alive(raw: Partial<Streak> | null | undefined, today = dayId()): Streak {
  const s = normalize(raw);
  const ok = s.last === today || s.last === addDays(today, -1);
  return { ...s, count: ok ? s.count : 0 };
}

/**
 * Join two copies (this phone and the account, or two phones). Each copy is a run of days in a
 * row ending on its `last`. If the runs touch or overlap they are one streak, so the result runs
 * from the earlier start to the later end. Otherwise the later run wins.
 */
export function mergeStreaks(a: Partial<Streak> | null | undefined, b: Partial<Streak> | null | undefined): Streak | null {
  const x = normalize(a), y = normalize(b);
  if (!x.last && !y.last) return null;
  if (!x.last) return y;
  if (!y.last) return x;
  const [late, early] = x.last >= y.last ? [x, y] : [y, x];
  const lateStart = addDays(late.last!, -(late.count - 1));
  const earlyStart = addDays(early.last!, -(early.count - 1));
  const joined = early.last! >= addDays(lateStart, -1);
  const start = joined && earlyStart < lateStart ? earlyStart : lateStart;
  const count = daysBetween(start, late.last!) + 1;
  return normalize({ last: late.last, count, best: Math.max(x.best, y.best, count), days: [...x.days, ...y.days] });
}

export const sameStreak = (a: Streak | null | undefined, b: Streak | null | undefined) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
