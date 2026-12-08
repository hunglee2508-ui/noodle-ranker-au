import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { ScoredNoodle } from './types';
import { products, pickFromProduct, pickFromRanked, type Pick } from './picks';
import type { Product } from './components/CatalogView';
import type { LoggedPrice } from './prices';

/** Everything the person saves lives on their own phone (localStorage). No accounts. */
export interface Checkin { key: string; rating: number; note: string; photo: string | null; date: string }
interface MeData { favs: string[]; tried: Checkin[]; list: string[]; prices: LoggedPrice[]; myStores: string[]; ranks: string[]; compare: string[]; alerts: boolean; alerted: string[] }
const EMPTY: MeData = { favs: [], tried: [], list: [], prices: [], myStores: [], ranks: [], compare: [], alerts: false, alerted: [] };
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
  checkin: (c: Checkin) => void;
  removeCheckin: (k: string, date: string) => void;
  logPrice: (p: LoggedPrice) => void;
  removePrice: (key: string, store: string) => void;
  toggleMyStore: (s: string) => void;
  placeRank: (key: string, index: number) => void;
  removeRank: (key: string) => void;
  toggleCompare: (key: string) => void;
  clearCompare: () => void;
  setAlerts: (on: boolean) => void;
  markAlerted: (ids: string[]) => void;
}

const Ctx = createContext<MeApi | null>(null);

export function MeProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<MeData>(load);
  useEffect(() => {
    try { localStorage.setItem(KEY, JSON.stringify(data)); } catch { /* storage full or blocked: keep in memory */ }
  }, [data]);
  const api = useMemo<MeApi>(() => ({
    ...data,
    isFav: (k) => data.favs.includes(k),
    toggleFav: (k) => setData((d) => ({ ...d, favs: d.favs.includes(k) ? d.favs.filter((x) => x !== k) : [k, ...d.favs] })),
    inList: (k) => data.list.includes(k),
    toggleList: (k) => setData((d) => ({ ...d, list: d.list.includes(k) ? d.list.filter((x) => x !== k) : [...d.list, k] })),
    clearList: () => setData((d) => ({ ...d, list: [] })),
    checkin: (c) => setData((d) => ({ ...d, tried: [c, ...d.tried] })),
    logPrice: (lp) => setData((d) => ({ ...d, prices: [lp, ...d.prices.filter((x) => !(x.key === lp.key && x.store === lp.store))] })),
    removePrice: (key, store) => setData((d) => ({ ...d, prices: d.prices.filter((x) => !(x.key === key && x.store === store)) })),
    toggleMyStore: (st) => setData((d) => ({ ...d, myStores: d.myStores.includes(st) ? d.myStores.filter((x) => x !== st) : [...d.myStores, st] })),
    placeRank: (key, index) => setData((d) => { const r = d.ranks.filter((x) => x !== key); r.splice(Math.max(0, Math.min(index, r.length)), 0, key); return { ...d, ranks: r }; }),
    removeRank: (key) => setData((d) => ({ ...d, ranks: d.ranks.filter((x) => x !== key) })),
    toggleCompare: (key) => setData((d) => ({ ...d, compare: d.compare.includes(key) ? d.compare.filter((x) => x !== key) : [...d.compare, key].slice(-2) })),
    clearCompare: () => setData((d) => ({ ...d, compare: [] })),
    setAlerts: (on) => setData((d) => ({ ...d, alerts: on })),
    markAlerted: (ids) => setData((d) => ({ ...d, alerted: [...new Set([...d.alerted, ...ids])].slice(-200) })),
    removeCheckin: (k, date) => setData((d) => ({ ...d, tried: d.tried.filter((t) => !(t.key === k && t.date === date)) })),
  }), [data]);
  return <Ctx.Provider value={api}>{children}</Ctx.Provider>;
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
  const fromProduct = (p: Product) => p.offers.filter((o) => o.in_stock !== false).forEach((o) => add(o.store, o.price_aud / o.count));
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
