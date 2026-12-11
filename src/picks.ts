import rankedRaw from './data/noodles.json';
import { fuzzyMatch, haystack } from './search';
import catalog from './data/catalog.json';
import photos from './data/photos.json';
import type { ScoredNoodle } from './types';
import type { Product } from './components/CatalogView';
import { recipeFor, type Recipe } from './recipes';

export const products = catalog as Product[];
const photoOf = photos as Record<string, string>;

/** One flash card: either a ranked noodle (has scores) or a catalog noodle (photo + price only). */
export interface Pick {
  key: string;
  brand: string;
  name: string;
  image: string | null;
  price: number | null; // per pack
  store: string | null;
  score: number | null; // overall 0-100 when ranked
  taste: number | null; // stars when ranked
  rankedId: string | null;
  special: boolean;
  note: string | null;
  recipe: Recipe;
  /** Usual per-pack price, when we know what a deal was down from. */
  was?: number | null;
}

const perPack = (p: Product) => {
  const known = p.offers.some((o) => !o.multi_unknown) ? p.offers.filter((o) => !o.multi_unknown) : p.offers;
  const pool = known.some((o) => o.in_stock !== false) ? known.filter((o) => o.in_stock !== false) : known;
  return pool.reduce((a, b) => (b.price_aud / b.count < a.price_aud / a.count ? b : a));
};

export function pickFromRanked(n: ScoredNoodle, special = false, note: string | null = null): Pick {
  return {
    key: `r-${n.id}`,
    brand: n.brand,
    name: n.name,
    image: photoOf[n.id] ?? null,
    price: n.scores.unitPrice,
    store: n.scores.cheapestAt ?? n.stores[0] ?? null,
    score: n.scores.overall,
    taste: n.taste_rating,
    rankedId: n.id,
    special,
    note,
    recipe: recipeFor(n),
  };
}

export function pickFromProduct(p: Product): Pick {
  const o = perPack(p);
  // A shop listing of a ranked noodle uses the ranked noodle's (translated) name.
  const r = p.ranked_id ? (rankedRaw as { id: string; brand: string; name: string }[]).find((x) => x.id === p.ranked_id) : null;
  return {
    key: `c-${p.id}`,
    brand: r?.brand ?? p.brand,
    name: r?.name ?? p.name,
    image: p.image,
    // A multipack with no stated size has no honest per-pack price.
    price: o.multi_unknown ? null : o.price_aud / o.count,
    store: o.store,
    score: null,
    taste: null,
    rankedId: p.ranked_id,
    special: p.offers.some((x) => x.on_special),
    note: null,
    recipe: recipeFor({ brand: p.brand, name: p.name, origin: p.origin, style: null, flavour: p.flavour }),
  };
}

/** Ranked matches first (best overall), then extra catalog noodles with photos. */
export function recommend(
  scored: ScoredNoodle[],
  rankedOk: (n: ScoredNoodle) => boolean,
  catalogOk: (p: Product) => boolean,
  max = 14,
): Pick[] {
  const ranked = scored.filter(rankedOk).sort((a, b) => (b.scores.overall ?? 0) - (a.scores.overall ?? 0)).slice(0, 8);
  const taken = new Set(ranked.map((n) => n.id));
  const extra = products
    .filter((p) => p.image && catalogOk(p) && !(p.ranked_id && taken.has(p.ranked_id)))
    .sort((a, b) => Number(b.offers.some((o) => o.on_special)) - Number(a.offers.some((o) => o.on_special)) || b.offers.length - a.offers.length)
    .slice(0, max - ranked.length);
  return [...ranked.map((n) => pickFromRanked(n)), ...extra.map(pickFromProduct)];
}

const STOP = new Set(['noodle', 'noodles', 'instant', 'flavour', 'flavor', 'pack', 'the', 'with', 'and', 'g', 'x', 'soup', 'ramen']);
const toks = (s: string) => new Set(s.toLowerCase().normalize('NFKD').replace(/[^\p{L}\p{N}\s]/gu, ' ').split(/\s+/).filter((w) => w.length > 1 && !STOP.has(w)));

/** Best matches for free text (e.g. a product name from a barcode lookup), ranked noodles first on ties. */
export function searchPicks(text: string, scored: ScoredNoodle[], limit = 5): Pick[] {
  const want = toks(text);
  if (!want.size) return [];
  const score = (s: string) => {
    const have = toks(s);
    let hit = 0;
    for (const w of want) if (have.has(w)) hit++;
    return hit / want.size;
  };
  // Exact word overlap first; a fuzzy match (typo, nickname, Chinese name) still counts.
  const fz = (brand: string, name: string) => (fuzzyMatch(haystack(brand, name), text) ? 0.5 : 0);
  const ranked = scored.map((n) => ({ s: Math.max(score(`${n.brand} ${n.name} ${n.brand_en ?? ''}`), fz(n.brand, n.name)) + 0.05, p: () => pickFromRanked(n) }));
  const cat = products.map((p) => ({ s: Math.max(score(`${p.brand} ${p.name}`), fz(p.brand, p.name)), p: () => pickFromProduct(p) }));
  return [...ranked, ...cat].filter((x) => x.s >= 0.34).sort((a, b) => b.s - a.s).slice(0, limit).map((x) => x.p());
}
