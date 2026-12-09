import { seenPrices } from './seen';
import type { Noodle } from './types';
import compare from './data/compare.json';
import { storeName } from './stores';

export interface PriceRow {
  store: string;
  perPack: number;
  label: string; // "5 for $5.60" or "$1.20"
  url: string | null;
  deal: boolean;
  inStock: boolean;
  mine?: string; // date, when the person logged this price themselves
  checked?: string | null; // YYYY-MM-DD the price was last seen
  per100?: number | null; // price per 100 g, when the pack weight is known
  seenBy?: number; // shelf price other people logged in the shop
}

export interface PriceBoard {
  rows: PriceRow[]; // one per store, cheapest first
  instore: string[]; // stocked there, but no price online
  cheapest: PriceRow | null;
}

interface CompareRow { store: string; price_aud: number; count: number; url: string | null; on_special: boolean; in_stock: boolean; checked?: string | null }
const byId = compare as Record<string, CompareRow[]>;

/** Asian grocers that stock most noodles but don't sell online. */
export const INSTORE_GROCERS = ['Thai Kee', 'Gong Grocer', 'Tong Li', 'KMall09'];

/** Store names someone can pick when logging a price they saw. */
export const LOG_STORES = ['Thai Kee', 'Gong Grocer', 'Tong Li', 'KMall09', 'Umall', 'Woolworths', 'Coles', 'Aldi', 'IGA', 'Other'];

function sourceStore(url: string | null): string | null {
  if (!url) return null;
  if (/woolworths\.com\.au/.test(url)) return 'Woolworths';
  if (/coles\.com\.au/.test(url)) return 'Coles';
  if (/umall\.com\.au/.test(url)) return 'Umall';
  if (/asianpantry/.test(url)) return 'Asian Pantry';
  if (/asiangroceronline/.test(url)) return 'Asian Grocer Online';
  return null;
}

const SEARCH: Record<string, (q: string) => string> = {
  Coles: (q) => `https://www.coles.com.au/search/products?q=${q}`,
  Woolworths: (q) => `https://www.woolworths.com.au/shop/search/products?searchTerm=${q}`,
  IGA: (q) => `https://www.igashop.com.au/search?q=${q}`,
  Aldi: (q) => `https://www.aldi.com.au/results?q=${q}`,
  Umall: (q) => `https://www.umall.com.au/search?keyword=${q}`,
  KMall09: (q) => `https://kmall09.com.au/search?q=${q}`,
  'Asian Pantry': (q) => `https://asianpantry.com.au/search?q=${q}`,
  'Asian Grocer Online': (q) => `https://www.asiangroceronline.com.au/search?q=${q}`,
  'Amazon AU': (q) => `https://www.amazon.com.au/s?k=${q}`,
  Costco: (q) => `https://www.costco.com.au/search?text=${q}`,
};

/** The store's own website search for this noodle, when the store sells online. */
export function storeSearchUrl(store: string, n: { brand: string; name: string }): string | null {
  const f = SEARCH[store];
  if (!f) return null;
  const q = `${n.brand.replace(/\s*\(.*\)/, '')} ${n.name.replace(/\s*\(.*\)/, '')}`.trim();
  return f(encodeURIComponent(q));
}

const money = (x: number) => `$${x.toFixed(2)}`;

export interface LoggedPrice { key: string; store: string; price: number; count: number; date: string }

/** Every price we know for a ranked noodle, one row per store, plus stores with in-store-only prices. */
export function priceBoard(n: Noodle, logged: LoggedPrice[] = []): PriceBoard {
  const best = new Map<string, PriceRow>();
  const add = (r: PriceRow) => {
    const cur = best.get(r.store);
    // An in-stock price beats a sold-out one; then the lower price wins; a price you logged wins ties.
    if (!cur || (r.inStock && !cur.inStock) || (r.inStock === cur.inStock && r.perPack < cur.perPack)) best.set(r.store, r);
  };
  const grams = n.net_weight_g && n.net_weight_g > 0 ? n.net_weight_g : null;
  const row = (store: string, price: number, count: number, url: string | null, deal: boolean, inStock = true, mine?: string, checked?: string | null): PriceRow => ({
    store: storeName(store), perPack: price / count, label: count > 1 ? `${count} for ${money(price)}` : money(price), url, deal, inStock, mine,
    checked: mine ?? checked ?? null, per100: grams ? (price / count / grams) * 100 : null,
  });

  for (const c of byId[n.id] ?? []) if (c.price_aud > 0 && c.count > 0) add(row(c.store, c.price_aud, c.count, c.url, c.on_special, c.in_stock, undefined, c.checked));
  for (const sp of n.store_prices ?? []) if (sp.price_aud > 0 && sp.count > 0) add(row(sp.store, sp.price_aud, sp.count, sp.url ?? null, !!sp.on_special, true, undefined, (sp as { checked?: string }).checked));
  const src = sourceStore(n.price_source);
  if (src && n.price_aud != null) add(row(src, n.price_aud, 1, n.price_source, false));
  if (src && n.multipack) add(row(src, n.multipack.price_aud, n.multipack.count, n.price_source, false));
  // Shelf prices other people saw (only where there's no better source for that shop).
  for (const sp of seenPrices().filter((x) => x.k === `r-${n.id}`)) {
    if (best.has(storeName(sp.store))) continue;
    add({ ...row(sp.store, sp.per, 1, null, false, true, undefined, new Date(sp.at).toISOString().slice(0, 10)), seenBy: sp.n });
  }
  for (const l of logged.filter((l) => l.key === `r-${n.id}`)) add(row(l.store, l.price, l.count, null, false, true, l.date));

  for (const r of best.values()) if (!r.url) r.url = storeSearchUrl(r.store, n);
  const rows = [...best.values()].sort((a, b) => Number(b.inStock) - Number(a.inStock) || a.perPack - b.perPack);
  const priced = new Set(rows.map((r) => r.store));
  const instore: string[] = [];
  for (const s of n.stores ?? []) {
    if (s === 'Asian grocers') INSTORE_GROCERS.forEach((g) => { if (!priced.has(g) && !instore.includes(g)) instore.push(g); });
    else {
      const name = storeName(s.replace(/\s*\(.*\)/, ''));
      if (!priced.has(name) && !instore.includes(name)) instore.push(name);
    }
  }
  return { rows, instore, cheapest: rows.find((r) => r.inStock) ?? rows[0] ?? null };
}
