// Things that change once a day, picked the same way on every phone (and on the server).

/** Sydney date like "2026-12-10". */
export function dayId(at = Date.now()) {
  const d = new Date(new Date(at).toLocaleString('en-US', { timeZone: 'Australia/Sydney' }));
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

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
