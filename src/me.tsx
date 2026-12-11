import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { ScoredNoodle } from './types';
import { products, pickFromProduct, pickFromRanked, type Pick } from './picks';
import type { Product } from './components/CatalogView';
import { shareSeen } from './seen';
import type { LoggedPrice } from './prices';
import { bump } from './streak';
import { EMPTY, merge, stampChanges, type MeData, type Checkin, type Ate } from './meSync';

export type { Checkin, Ate } from './meSync';
const KEY = 'noodle-ranker-me-v1';
const STREAK_KEY = 'noodle-open-streak-v1';

function load(): MeData {
  try { return { ...EMPTY, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') }; } catch { return EMPTY; }
}

interface MeApi extends MeData {
  isFav: (k: string) => boolean;
  toggleFav: (k: string) => void;
  inList: (k: string) => boolean;
  toggleList: (k: string) => void;
  /** Put a removed saved noodle back where it was (Undo). */
  restoreFav: (k: string, index: number) => void;
  /** Put a removed list item back where it was, with its count and tick (Undo). */
  restoreListItem: (k: string, index: number, qty: number | undefined, got: boolean) => void;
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
  signOut: () => Promise<string | null>;
  deleteAccount: () => Promise<string | null>;
}

export interface Account { id: string; email: string; name: string; admin?: boolean }

/** This phone's push address, if alerts are on, so sign-out can unlink it from the account. */
async function pushEndpoint(): Promise<string | null> {
  try {
    const reg = await navigator.serviceWorker?.getRegistration();
    return (await reg?.pushManager.getSubscription())?.endpoint ?? null;
  } catch { return null; }
}

/** Turn off alerts on this phone (they were for the account that is leaving). */
async function stopPush() {
  try {
    const reg = await navigator.serviceWorker?.getRegistration();
    const sub = await reg?.pushManager.getSubscription();
    if (!sub) return;
    await fetch('/api/push/subscribe', { method: 'DELETE', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ endpoint: sub.endpoint }) }).catch(() => {});
    await sub.unsubscribe().catch(() => {});
  } catch { /* no service worker */ }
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
  // Every change made on this phone notes what was added or removed, for syncing.
  const update = (fn: (d: MeData) => MeData) => setData((d) => stampChanges(d, fn(d)));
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

  // Signed out: this phone keeps nothing of the account, so the next person starts clean.
  const forget = () => {
    ready.current = false;
    setUser(null);
    setData(EMPTY);
    try {
      localStorage.removeItem(KEY);
      localStorage.setItem(STREAK_KEY, JSON.stringify(bump(null).s)); // today's open still counts
    } catch { /* storage blocked */ }
  };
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
    signOut: async () => {
      // Save the latest changes to the account first, so nothing made on this phone is lost.
      if (ready.current) {
        const r = await api('/api/data', { method: 'PUT', body: JSON.stringify(data) });
        if (!r.ok) return r.data.error ?? 'Could not save your latest changes. Try again when you have signal.';
      }
      const endpoint = await pushEndpoint();
      await api('/api/logout', { method: 'POST', body: JSON.stringify({ endpoint }) });
      await stopPush();
      forget();
      return null;
    },
    deleteAccount: async () => {
      const r = await api('/api/me', { method: 'DELETE' });
      if (!r.ok) return r.data.error ?? 'Could not delete the account. Try again.';
      await stopPush();
      forget();
      return null;
    },
  };
  const meApi = useMemo<MeApi>(() => ({
    ...data,
    ...account,
    isFav: (k) => data.favs.includes(k),
    toggleFav: (k) => update((d) => ({ ...d, favs: d.favs.includes(k) ? d.favs.filter((x) => x !== k) : [k, ...d.favs] })),
    inList: (k) => data.list.includes(k),
    toggleList: (k) => update((d) => ({ ...d, list: d.list.includes(k) ? d.list.filter((x) => x !== k) : [...d.list, k] })),
    clearList: () => update((d) => ({ ...d, list: [], qty: {}, got: [] })),
    restoreFav: (k, i) => update((d) => {
      if (d.favs.includes(k)) return d;
      const favs = [...d.favs]; favs.splice(Math.max(0, Math.min(i, favs.length)), 0, k);
      return { ...d, favs };
    }),
    restoreListItem: (k, i, q, got) => update((d) => {
      if (d.list.includes(k)) return d;
      const list = [...d.list]; list.splice(Math.max(0, Math.min(i, list.length)), 0, k);
      const qty = { ...(d.qty ?? {}) }; if (q && q > 1) qty[k] = q;
      const g = (d.got ?? []).filter((x) => x !== k);
      return { ...d, list, qty, got: got ? [...g, k] : g };
    }),
    setQty: (k, n) => update((d) => {
      if (n <= 0) { const { [k]: _gone, ...rest } = d.qty ?? {}; void _gone; return { ...d, list: d.list.filter((x) => x !== k), qty: rest, got: (d.got ?? []).filter((x) => x !== k) }; }
      return { ...d, list: d.list.includes(k) ? d.list : [...d.list, k], qty: { ...(d.qty ?? {}), [k]: Math.min(99, n) } };
    }),
    setStreak: (st) => update((d) => ({ ...d, streak: st })),
    setTaste: (x) => update((d) => ({ ...d, taste: x })),
    toggleGot: (k) => update((d) => ({ ...d, got: (d.got ?? []).includes(k) ? (d.got ?? []).filter((x) => x !== k) : [...(d.got ?? []), k] })),
    checkin: (c) => {
      update((d) => ({ ...d, tried: [c, ...d.tried] }));
      if (user) api('/api/ratings', { method: 'POST', body: JSON.stringify({ key: c.key, rating: c.rating }) });
    },
    logPrice: (lp) => {
      update((d) => ({ ...d, prices: [lp, ...d.prices.filter((x) => !(x.key === lp.key && x.store === lp.store))] }));
      // Signed in: share it so others see the shelf price too.
      if (user) shareSeen({ key: lp.key, store: lp.store, price: lp.price, count: lp.count });
    },
    ate: (key, price) => update((d) => {
      const left = d.pantry?.[key];
      const pantry = left ? { ...d.pantry, [key]: Math.max(0, left - 1) } : d.pantry ?? {};
      return { ...d, diary: [{ key, at: new Date().toISOString(), price: price ?? null }, ...(d.diary ?? [])].slice(0, 1000), pantry };
    }),
    unAte: (at) => update((d) => ({ ...d, diary: (d.diary ?? []).filter((x) => x.at !== at) })),
    setPantry: (key, count) => update((d) => { const p = { ...(d.pantry ?? {}) }; if (count > 0) p[key] = Math.min(99, count); else delete p[key]; return { ...d, pantry: p }; }),
    setNightly: (on) => update((d) => ({ ...d, nightly: on })),
    removePrice: (key, store) => update((d) => ({ ...d, prices: d.prices.filter((x) => !(x.key === key && x.store === store)) })),
    toggleMyStore: (st) => update((d) => ({ ...d, myStores: d.myStores.includes(st) ? d.myStores.filter((x) => x !== st) : [...d.myStores, st] })),
    placeRank: (key, index) => update((d) => { const r = d.ranks.filter((x) => x !== key); r.splice(Math.max(0, Math.min(index, r.length)), 0, key); return { ...d, ranks: r }; }),
    removeRank: (key) => update((d) => ({ ...d, ranks: d.ranks.filter((x) => x !== key) })),
    toggleCompare: (key) => update((d) => ({ ...d, compare: d.compare.includes(key) ? d.compare.filter((x) => x !== key) : [...d.compare, key].slice(-2) })),
    clearCompare: () => update((d) => ({ ...d, compare: [] })),
    setAlerts: (on) => update((d) => ({ ...d, alerts: on })),
    markAlerted: (ids) => update((d) => ({ ...d, alerted: [...new Set([...d.alerted, ...ids])].slice(-200) })),
    removeCheckin: (k, date) => update((d) => ({ ...d, tried: d.tried.filter((t) => !(t.key === k && t.date === date)) })),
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
