/** Sydney-time week id like "2026-12-07" (the Monday). Shared by the app and the API. */
export function weekId(at = Date.now()) {
  const d = new Date(new Date(at).toLocaleString('en-US', { timeZone: 'Australia/Sydney' }));
  const day = (d.getDay() + 6) % 7; // Monday = 0
  d.setDate(d.getDate() - day);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}
export const lastWeekId = (at = Date.now()) => weekId(at - 7 * 86400_000);

/** Four noodles to vote on this week, picked the same way on every phone. */
export function weekOptions<T extends { id: string }>(week: string, pool: T[], n = 4): T[] {
  let h = 2166136261;
  for (const c of week) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  const rnd = () => ((h = Math.imul(h ^ (h >>> 15), 2246822507) >>> 0) / 4294967296);
  const copy = [...pool];
  const out: T[] = [];
  while (out.length < n && copy.length) out.push(copy.splice(Math.floor(rnd() * copy.length), 1)[0]);
  return out;
}
