import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { ScoredNoodle } from './types';
import { products, pickFromProduct, pickFromRanked, type Pick } from './picks';
import type { Product } from './components/CatalogView';
import { shareSeen } from './seen';
import type { LoggedPrice } from './prices';

/** Everything the person saves lives on their phone (localStorage). Signing in also syncs it to their account. */
export interface Checkin { key: string; rating: number; note: string; photo: string | null; date: string }
/** One noodle eaten (diary), with the price per pack paid if known. */
export interface Ate { key: string; at: string; price?: number | null }
interface MeData { favs: string[]; tried: Checkin[]; list: string[]; prices: LoggedPrice[]; myStores: string[]; ranks: string[]; compare: string[]; alerts: boolean; alerted: string[]; diary: Ate[]; pantry: Record<string, number>; nightly: boolean; qty: Record<string, number>; got: string[]; taste?: { countries: string[]; spice: number } | null; streak?: { last: string | null; count: number; best: number; days: string[] } | null }
const EMPTY: MeData = { favs: [], tried: [], list: [], prices: [], myStores: [], ranks: [], compare: [], alerts: false, alerted: [], diary: [], pantry: {}, nightly: false, qty: {}, got: [] };
const KEY = 'noodle-ranker-me-v1';

function load(): MeData {
  try { return { ...EMPTY, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') }; } catch { return EMPTY; }
}

interface MeApi extends MeData {
  isFav: (k: string) => boolean;
  toggleFav: (k: string) => void;
  inList: (k: string) => boolean;
  toggleList: (k: string) => void;
  clearList: () => void;
  setQty: (k: string, n: number) => void;
  toggleGot: (k: string) => void;
  setStreak: (s: MeData['streak']) => void;
  setTaste: (x: MeData['taste']) => void;
  checkin: (c: Checkin) => void;
  removeCheckin: (k: string, date: string) => void;
  logPrice: (p: LoggedPrice) => void;
  ate: (key: string, price?: number | null) => void;
  unAte: (at: string) => void;
  setPantry: (key: string, count: number) => void;
  setNightly: (on: boolean) => void;
  removePrice: (key: string, store: string) => void;
  toggleMyStore: (s: string) => void;
  placeRank: (key: string, index: number) => void;
  removeRank: (key: string) => void;
  toggleCompare: (key: string) => void;
  clearCompare: () => void;
  setAlerts: (on: boolean) => void;
  markAlerted: (ids: string[]) => void;
  user: Account | null;
  syncing: boolean;
  signUp: (email: string, password: string, name: string) => Promise<string | null>;
  signIn: (email: string, password: string) => Promise<string | null>;
  signInGoogle: (credential: string) => Promise<string | null>;
  signOut: () => Promise<void>;
  deleteAccount: () => Promise<void>;
}

export interface Account { id: string; email: string; name: string; admin?: boolean }

/** Merge two copies of saved data: union of lists, keep the newer check-ins and prices. */
function merge(a: MeData, b: MeData): MeData {
  const u = <T,>(x: T[], y: T[], key: (v: T) => string) => { const m = new Map<string, T>(); for (const v of [...x, ...y]) if (!m.has(key(v))) m.set(key(v), v); return [...m.values()]; };
  return {
    ...a, ...b,
    favs: u(a.favs, b.favs, (x) => x),
    list: u(a.list, b.list, (x) => x),
    tried: u(a.tried, b.tried, (c) => `${c.key}@${c.date}`).sort((x, y) => y.date.localeCompare(x.date)),
    prices: u(a.prices, b.prices, (p) => `${p.key}@${p.store}`),
    myStores: u(a.myStores, b.myStores, (x) => x),
    ranks: u(b.ranks, a.ranks, (x) => x),
    alerted: u(a.alerted, b.alerted, (x) => x).slice(-200),
    diary: u(a.diary ?? [], b.diary ?? [], (x) => `${x.key}@${x.at}`).sort((x, y) => y.at.localeCompare(x.at)).slice(0, 1000),
    pantry: { ...(a.pantry ?? {}), ...(b.pantry ?? {}) },
    qty: { ...(a.qty ?? {}), ...(b.qty ?? {}) },
    got: [],
    taste: b.taste ?? a.taste ?? null,
    streak: !a.streak?.last ? b.streak : !b.streak?.last ? a.streak : (a.streak.last > b.streak.last || (a.streak.last === b.streak.last && a.streak.count >= b.streak.count) ? a.streak : b.streak),
    compare: a.compare,
  };
}

async function api<T>(path: string, init?: RequestInit): Promise<{ ok: boolean; data: T & { error?: string } }> {
  try {
    const r = await fetch(path, { credentials: 'same-origin', headers: { 'content-type': 'application/json' }, ...init });
    const data = await r.json().catch(() => ({}));
    return { ok: r.ok, data };
  } catch { return { ok: false, data: { error: 'No connection. Try again.' } as T & { error?: string } }; }
}

const Ctx = createContext<MeApi | null>(null);

export function MeProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<MeData>(load);
  const [user, setUser] = useState<Account | null>(null);
  const [syncing, setSyncing] = useState(false);
  const ready = useRef(false);
  useEffect(() => {
    try { localStorage.setItem(KEY, JSON.stringify(data)); } catch { /* storage full or blocked: keep in memory */ }
  }, [data]);

  // Pull the account's copy, merge it with this phone's, and push the result back.
  const pullMerge = async () => {
    setSyncing(true);
    const r = await api<{ data: MeData | null }>('/api/data');
    if (r.ok) {
      let merged: MeData | null = null;
      setData((local) => { merged = r.data.data ? merge(local, { ...EMPTY, ...r.data.data }) : local; return merged; });
      await new Promise((res) => setTimeout(res, 0));
      if (merged) await api('/api/data', { method: 'PUT', body: JSON.stringify(merged) });
    }
    ready.current = true;
    setSyncing(false);
  };

  useEffect(() => {
    api<{ user: Account | null }>('/api/me').then((r) => { if (r.ok && r.data.user) { setUser(r.data.user); pullMerge(); } });
  }, []);

  // After any change, save to the account a moment later.
  useEffect(() => {
    if (!user || !ready.current) return;
    const t = window.setTimeout(() => { api('/api/data', { method: 'PUT', body: JSON.stringify(data) }); }, 1500);
    return () => window.clearTimeout(t);
  }, [data, user]);

  const account = {
    user, syncing,
    signUp: async (email: string, password: string, name: string) => {
      const r = await api<{ user: Account }>('/api/signup', { method: 'POST', body: JSON.stringify({ email, password, name }) });
      if (!r.ok) return r.data.error ?? 'Could not create the account.';
      setUser(r.data.user); await pullMerge(); return null;
    },
    signIn: async (email: string, password: string) => {
      const r = await api<{ user: Account }>('/api/login', { method: 'POST', body: JSON.stringify({ email, password }) });
      if (!r.ok) return r.data.error ?? 'Could not sign in.';
      setUser(r.data.user); await pullMerge(); return null;
    },
    signInGoogle: async (credential: string) => {
      const r = await api<{ user: Account }>('/api/google', { method: 'POST', body: JSON.stringify({ credential }) });
      if (!r.ok) return r.data.error ?? 'Google sign-in failed.';
      setUser(r.data.user); await pullMerge(); return null;
    },
    signOut: async () => { await api('/api/logout', { method: 'POST' }); setUser(null); ready.current = false; },
    deleteAccount: async () => { await api('/api/me', { method: 'DELETE' }); setUser(null); ready.current = false; },
  };
  const meApi = useMemo<MeApi>(() => ({
    ...data,
    ...account,
    isFav: (k) => data.favs.includes(k),
    toggleFav: (k) => setData((d) => ({ ...d, favs: d.favs.includes(k) ? d.favs.filter((x) => x !== k) : [k, ...d.favs] })),
    inList: (k) => data.list.includes(k),
    toggleList: (k) => setData((d) => ({ ...d, list: d.list.includes(k) ? d.list.filter((x) => x !== k) : [...d.list, k] })),
    clearList: () => setData((d) => ({ ...d, list: [], qty: {}, got: [] })),
    setQty: (k, n) => setData((d) => {
      if (n <= 0) { const { [k]: _gone, ...rest } = d.qty ?? {}; void _gone; return { ...d, list: d.list.filter((x) => x !== k), qty: rest, got: (d.got ?? []).filter((x) => x !== k) }; }
      return { ...d, list: d.list.includes(k) ? d.list : [...d.list, k], qty: { ...(d.qty ?? {}), [k]: Math.min(99, n) } };
    }),
    setStreak: (st) => setData((d) => ({ ...d, streak: st })),
    setTaste: (x) => setData((d) => ({ ...d, taste: x })),
    toggleGot: (k) => setData((d) => ({ ...d, got: (d.got ?? []).includes(k) ? (d.got ?? []).filter((x) => x !== k) : [...(d.got ?? []), k] })),
    checkin: (c) => {
      setData((d) => ({ ...d, tried: [c, ...d.tried] }));
      if (user) api('/api/ratings', { method: 'POST', body: JSON.stringify({ key: c.key, rating: c.rating }) });
    },
    logPrice: (lp) => {
      setData((d) => ({ ...d, prices: [lp, ...d.prices.filter((x) => !(x.key === lp.key && x.store === lp.store))] }));
      // Signed in: share it so others see the shelf price too.
      if (user) shareSeen({ key: lp.key, store: lp.store, price: lp.price, count: lp.count });
    },
    ate: (key, price) => setData((d) => {
      const left = d.pantry?.[key];
      const pantry = left ? { ...d.pantry, [key]: Math.max(0, left - 1) } : d.pantry ?? {};
      return { ...d, diary: [{ key, at: new Date().toISOString(), price: price ?? null }, ...(d.diary ?? [])].slice(0, 1000), pantry };
    }),
    unAte: (at) => setData((d) => ({ ...d, diary: (d.diary ?? []).filter((x) => x.at !== at) })),
    setPantry: (key, count) => setData((d) => { const p = { ...(d.pantry ?? {}) }; if (count > 0) p[key] = Math.min(99, count); else delete p[key]; return { ...d, pantry: p }; }),
    setNightly: (on) => setData((d) => ({ ...d, nightly: on })),
    removePrice: (key, store) => setData((d) => ({ ...d, prices: d.prices.filter((x) => !(x.key === key && x.store === store)) })),
    toggleMyStore: (st) => setData((d) => ({ ...d, myStores: d.myStores.includes(st) ? d.myStores.filter((x) => x !== st) : [...d.myStores, st] })),
    placeRank: (key, index) => setData((d) => { const r = d.ranks.filter((x) => x !== key); r.splice(Math.max(0, Math.min(index, r.length)), 0, key); return { ...d, ranks: r }; }),
    removeRank: (key) => setData((d) => ({ ...d, ranks: d.ranks.filter((x) => x !== key) })),
    toggleCompare: (key) => setData((d) => ({ ...d, compare: d.compare.includes(key) ? d.compare.filter((x) => x !== key) : [...d.compare, key].slice(-2) })),
    clearCompare: () => setData((d) => ({ ...d, compare: [] })),
    setAlerts: (on) => setData((d) => ({ ...d, alerts: on })),
    markAlerted: (ids) => setData((d) => ({ ...d, alerted: [...new Set([...d.alerted, ...ids])].slice(-200) })),
    removeCheckin: (k, date) => setData((d) => ({ ...d, tried: d.tried.filter((t) => !(t.key === k && t.date === date)) })),
  }), [data, user, syncing]);
  return <Ctx.Provider value={meApi}>{children}</Ctx.Provider>;
}

export const useMe = () => {
  const v = useContext(Ctx);
  if (!v) throw new Error('useMe outside MeProvider');
  return v;
};

/* ---------- Looking up a saved key ---------- */

const productById = new Map(products.map((p) => [p.id, p]));

export function resolvePick(key: string, scored: ScoredNoodle[]): Pick | null {
  if (key.startsWith('r-')) {
    const n = scored.find((x) => x.id === key.slice(2));
    return n ? pickFromRanked(n) : null;
  }
  const p = productById.get(key.slice(2));
  return p ? pickFromProduct(p) : null;
}

/** Every store price we know for a saved noodle, cheapest per pack per store. */
export function offersFor(key: string, scored: ScoredNoodle[]): { store: string; perPack: number }[] {
  const best = new Map<string, number>();
  const add = (store: string, per: number) => { if (per > 0 && (!best.has(store) || per < best.get(store)!)) best.set(store, per); };
  const fromProduct = (p: Product) => p.offers.filter((o) => o.in_stock !== false && !o.multi_unknown).forEach((o) => add(o.store, o.price_aud / o.count));
  if (key.startsWith('r-')) {
    const id = key.slice(2);
    const n = scored.find((x) => x.id === id);
    if (n) {
      n.store_prices.forEach((sp) => add(sp.store, sp.price_aud / sp.count));
      const base = n.multipack ? n.multipack.price_aud / n.multipack.count : n.price_aud;
      if (base != null) {
        // A base price with no named store: count it at the big supermarkets it's listed at.
        for (const s of n.stores) if (['Coles', 'Woolworths', 'Aldi', 'IGA'].includes(s)) add(s, base);
      }
    }
    products.filter((p) => p.ranked_id === id).forEach(fromProduct);
  } else {
    const p = productById.get(key.slice(2));
    if (p) fromProduct(p);
  }
  return [...best.entries()].map(([store, perPack]) => ({ store, perPack })).sort((a, b) => a.perPack - b.perPack);
}

/* ---------- Badges ---------- */

export interface Badge { id: string; emoji: string; name: string; how: string; got: boolean; progress: string }

export function badgesFor(tried: Checkin[], scored: ScoredNoodle[]): Badge[] {
  const unique = [...new Set(tried.map((t) => t.key))];
  const ranked = unique.map((k) => (k.startsWith('r-') ? scored.find((n) => n.id === k.slice(2)) : null)).filter((n): n is ScoredNoodle => !!n);
  const brandsOf = unique.map((k) => {
    if (k.startsWith('r-')) return scored.find((n) => n.id === k.slice(2))?.brand ?? '';
    return productById.get(k.slice(2))?.brand ?? '';
  });
  const countries = new Set(ranked.map((n) => n.origin));
  const count = (pred: (n: ScoredNoodle) => boolean) => ranked.filter(pred).length;
  const korean = count((n) => n.origin === 'South Korea') + brandsOf.filter((b, i) => !unique[i].startsWith('r-') && ['Nongshim', 'Samyang', 'Ottogi', 'Paldo'].includes(b)).length;
  const chinese = count((n) => ['China', 'Taiwan', 'Hong Kong'].includes(n.origin)) + brandsOf.filter((b, i) => !unique[i].startsWith('r-') && ['Master Kong', 'Uni-President', 'Baixiang', 'Jinmailang', 'Tang Daren'].includes(b)).length;
  const spicy = count((n) => n.spice >= 2);
  const photos = tried.filter((t) => t.photo).length;
  const b = (id: string, emoji: string, name: string, how: string, have: number, need: number): Badge =>
    ({ id, emoji, name, how, got: have >= need, progress: `${Math.min(have, need)}/${need}` });
  return [
    b('first', '🥢', 'First slurp', 'Check in your first noodle', unique.length, 1),
    b('five', '🍜', 'Regular', 'Try 5 different noodles', unique.length, 5),
    b('twenty', '🏆', 'Noodle nerd', 'Try 20 different noodles', unique.length, 20),
    b('korea', '🍲', 'Seoul searching', 'Try 5 Korean noodles', korean, 5),
    b('china', '🥟', 'Kang Shi Fu fan', 'Try 5 Chinese noodles', chinese, 5),
    b('spicy', '🌶️', 'Fire-proof', 'Try 3 spicy noodles', spicy, 3),
    b('world', '🌏', 'World tour', 'Try noodles from 4 countries', countries.size, 4),
    b('photo', '📸', 'Food blogger', 'Add 3 photos', photos, 3),
  ];
}

/** Shrink a photo to a small JPEG so it fits in the phone's storage. */
export function shrinkPhoto(file: File, max = 480): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = Math.round(img.width * scale); c.height = Math.round(img.height * scale);
      c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(img.src);
      resolve(c.toDataURL('image/jpeg', 0.72));
    };
    img.onerror = reject;
    img.src = URL.createObjectURL(file);
  });
}

/* ---------- Names for any saved key, without needing scores ---------- */
import rawNoodles from './data/noodles.json';
const rankedById = new Map((rawNoodles as { id: string; brand: string; name: string }[]).map((n) => [n.id, n]));
export function labelFor(key: string): { brand: string; name: string } {
  if (key.startsWith('r-')) { const n = rankedById.get(key.slice(2)); if (n) return { brand: n.brand.replace(/\s*\(.*\)/, ''), name: n.name.replace(/\s*\([^)]*[\u4e00-\u9fff][^)]*\)/, '') }; }
  const p = productById.get(key.slice(2));
  return p ? { brand: p.brand, name: p.name } : { brand: '', name: key };
}
