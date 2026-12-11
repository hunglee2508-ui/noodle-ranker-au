// Things that change once a day, picked the same way on every phone (and on the server).

const sydneyDate = new Intl.DateTimeFormat('en-CA', { timeZone: 'Australia/Sydney', year: 'numeric', month: '2-digit', day: '2-digit' });

/**
 * Sydney date like "2026-12-10". Built from the date parts, not by re-parsing a locale string,
 * which some browsers read as the wrong day or as no date at all.
 */
export function dayId(at = Date.now()) {
  const parts = Object.fromEntries(sydneyDate.formatToParts(new Date(at)).map((p) => [p.type, p.value]));
  return `${parts.year}-${parts.month}-${parts.day}`;
}

/** The day id n days after (or before, if n < 0) a day id. Counts calendar days, so daylight saving can't skip one. */
export function addDays(day: string, n: number) {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}

/** Calendar days from day a to day b (b - a). */
export const daysBetween = (a: string, b: string) => Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86400_000);

/** Day number since launch, for "Noodle-dle #12". */
export const dayNumber = (day = dayId()) => Math.floor((Date.parse(`${day}T00:00:00Z`) - Date.parse('2026-12-10T00:00:00Z')) / 86400_000) + 1;

function seed(s: string) {
  let h = 2166136261;
  for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => ((h = Math.imul(h ^ (h >>> 15), 2246822507) >>> 0) / 4294967296);
}

/** n distinct items from a list, the same for everyone on that day. Sort the list first so it's stable. */
export function dailyPick<T extends { id: string }>(day: string, salt: string, list: T[], n = 1): T[] {
  const pool = [...list].sort((a, b) => a.id.localeCompare(b.id));
  const rnd = seed(`${salt}:${day}`);
  const out: T[] = [];
  while (out.length < n && pool.length) out.push(pool.splice(Math.floor(rnd() * pool.length), 1)[0]);
  return out;
}
