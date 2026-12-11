import type { LoggedPrice } from './prices';
import { mergeStreaks } from './streak';

/** Everything the person saves lives on their phone (localStorage). Signing in also syncs it to their account. */
export interface Checkin { key: string; rating: number; note: string; photo: string | null; date: string }
/** One noodle eaten (diary), with the price per pack paid if known. */
export interface Ate { key: string; at: string; price?: number | null }
export interface MeData { favs: string[]; tried: Checkin[]; list: string[]; prices: LoggedPrice[]; myStores: string[]; ranks: string[]; compare: string[]; alerts: boolean; alerted: string[]; diary: Ate[]; pantry: Record<string, number>; nightly: boolean; qty: Record<string, number>; got: string[]; taste?: { countries: string[]; spice: number } | null; streak?: { last: string | null; count: number; best: number; days: string[] } | null; marks?: Record<string, number> }
export const EMPTY: MeData = { favs: [], tried: [], list: [], prices: [], myStores: [], ranks: [], compare: [], alerts: false, alerted: [], diary: [], pantry: {}, nightly: false, qty: {}, got: [] };
/* ---------- Remembering adds and removes, so a delete on one phone isn't undone by another ---------- */

/** Every saved item as an id, with a value for the ones that hold a number (pantry, shopping qty). */
function itemIds(d: MeData): Map<string, string> {
  const m = new Map<string, string>();
  for (const k of d.favs) m.set(`fav:${k}`, '');
  for (const k of d.list) m.set(`list:${k}`, '');
  for (const c of d.tried) m.set(`tried:${c.key}@${c.date}`, '');
  for (const p of d.prices) m.set(`price:${p.key}@${p.store}`, '');
  for (const st of d.myStores) m.set(`store:${st}`, '');
  for (const x of d.diary ?? []) m.set(`diary:${x.key}@${x.at}`, '');
  for (const k of d.ranks) m.set(`rank:${k}`, '');
  for (const [k, n] of Object.entries(d.pantry ?? {})) m.set(`pantry:${k}`, String(n));
  for (const [k, n] of Object.entries(d.qty ?? {})) m.set(`qty:${k}`, String(n));
  return m;
}

const MAX_MARKS = 3000;

/** Note when each item was added (+time) or removed (-time) by this change. */
export function stampChanges(before: MeData, after: MeData, now = Date.now()): MeData {
  const was = itemIds(before), is = itemIds(after);
  const marks = { ...(after.marks ?? {}) };
  let changed = false;
  const mark = (id: string, sign: 1 | -1) => {
    const t = Math.max(now, Math.abs(marks[id] ?? 0) + 1);
    marks[id] = sign * t; changed = true;
  };
  for (const [id, v] of is) if (!was.has(id) || was.get(id) !== v) mark(id, 1);
  for (const id of was.keys()) if (!is.has(id)) mark(id, -1);
  if (!changed) return after;
  return { ...after, marks: trimMarks(marks) };
}

function trimMarks(marks: Record<string, number>): Record<string, number> {
  const e = Object.entries(marks);
  if (e.length <= MAX_MARKS) return marks;
  return Object.fromEntries(e.sort((x, y) => Math.abs(y[1]) - Math.abs(x[1])).slice(0, MAX_MARKS));
}

/** For each item keep whichever add or remove happened last. */
function mergeMarks(a: Record<string, number> = {}, b: Record<string, number> = {}): Record<string, number> {
  const m = { ...a };
  for (const [id, t] of Object.entries(b)) if (m[id] === undefined || Math.abs(t) > Math.abs(m[id]) || (Math.abs(t) === Math.abs(m[id]) && t < 0)) m[id] = t;
  return trimMarks(m);
}

/** Pantry or shopping qty: take each count from the copy that changed it last. */
function mergeCounts(prefix: string, a: Record<string, number> = {}, b: Record<string, number> = {}, am: Record<string, number> = {}, bm: Record<string, number> = {}, marks: Record<string, number>) {
  const out: Record<string, number> = {};
  for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) {
    const id = `${prefix}:${k}`;
    if ((marks[id] ?? 0) < 0) continue;
    const ta = Math.abs(am[id] ?? 0), tb = Math.abs(bm[id] ?? 0);
    const v = k in a && k in b ? (ta > tb ? a[k] : b[k]) : (b[k] ?? a[k]);
    if (v !== undefined) out[k] = v;
  }
  return out;
}

/** Merge two copies of saved data: union of lists, keep the newer check-ins and prices. */
export function merge(a: MeData, b: MeData): MeData {
  const marks = mergeMarks(a.marks, b.marks);
  const gone = (id: string) => (marks[id] ?? 0) < 0;
  const u0 = <T,>(x: T[], y: T[], key: (v: T) => string) => { const m = new Map<string, T>(); for (const v of [...x, ...y]) if (!m.has(key(v))) m.set(key(v), v); return [...m.values()]; };
  // Union of both copies, minus anything that was removed after it was added.
  const u = <T,>(x: T[], y: T[], key: (v: T) => string, prefix?: string) => u0(x, y, key).filter((v) => !prefix || !gone(`${prefix}:${key(v)}`));
  return {
    ...a, ...b,
    favs: u(a.favs, b.favs, (x) => x, 'fav'),
    list: u(a.list, b.list, (x) => x, 'list'),
    tried: u(a.tried, b.tried, (c) => `${c.key}@${c.date}`, 'tried').sort((x, y) => y.date.localeCompare(x.date)),
    prices: u(a.prices, b.prices, (p) => `${p.key}@${p.store}`, 'price'),
    myStores: u(a.myStores, b.myStores, (x) => x, 'store'),
    ranks: u(b.ranks, a.ranks, (x) => x, 'rank'),
    alerted: u(a.alerted, b.alerted, (x) => x).slice(-200),
    diary: u(a.diary ?? [], b.diary ?? [], (x) => `${x.key}@${x.at}`, 'diary').sort((x, y) => y.at.localeCompare(x.at)).slice(0, 1000),
    pantry: Object.keys(marks).length ? mergeCounts('pantry', a.pantry, b.pantry, a.marks, b.marks, marks) : { ...(a.pantry ?? {}), ...(b.pantry ?? {}) },
    qty: Object.keys(marks).length ? mergeCounts('qty', a.qty, b.qty, a.marks, b.marks, marks) : { ...(a.qty ?? {}), ...(b.qty ?? {}) },
    marks,
    got: [],
    taste: b.taste ?? a.taste ?? null,
    streak: mergeStreaks(a.streak, b.streak),
    compare: a.compare,
  };
}

