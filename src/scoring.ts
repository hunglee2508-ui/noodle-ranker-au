import { priceBoard } from './prices';
import type { Noodle, Scores, ScoredNoodle, Weights } from './types';

/** Cheapest in-stock per-pack price across every store we know, else the base price. */
export function cheapest(n: Noodle): { price: number; store: string | null } | null {
  const c = priceBoard(n).cheapest;
  const base = n.multipack && n.multipack.count > 0 ? Math.min(n.price_aud ?? Infinity, n.multipack.price_aud / n.multipack.count) : n.price_aud;
  if (c && (base == null || c.perPack <= base || c.store)) return { price: c.perPack, store: c.store };
  return base != null && Number.isFinite(base) ? { price: base, store: null } : null;
}

export function unitPrice(n: Noodle): number | null {
  return cheapest(n)?.price ?? null;
}

export function pricePer100g(n: Noodle): number | null {
  const p = unitPrice(n);
  if (p == null || !n.net_weight_g) return null;
  return (p / n.net_weight_g) * 100;
}

/** Per-100g value of a per-pack nutrient. */
export function per100g(n: Noodle, perPack: number | null): number | null {
  if (perPack == null || !n.net_weight_g) return null;
  return (perPack / n.net_weight_g) * 100;
}

const NEUTRAL = 50;
const clamp =(x: number, lo = 0, hi = 100) => Math.max(lo, Math.min(hi, x));

/**
 * Health score 0-100 (higher = better), from per-100g figures.
 * Penalties based loosely on UK FSA traffic-light thresholds:
 *   sodium  > 600 mg/100g = high, sat fat > 5 g/100g = high, sugars > 22.5 g = high.
 * Sodium also counts per pack against the 2000 mg daily target, so a big salty pack can't score well.
 * Small bonus for protein.
 */
export function healthScore(n: Noodle): number | null {
  const nut = n.nutrition_per_pack;
  const sodium = per100g(n, nut.sodium_mg);
  const sat = per100g(n, nut.sat_fat_g);
  const energy = per100g(n, nut.energy_kj);
  // Sodium is the main health driver for instant noodles; without it the score would be misleading.
  if (sodium == null) return null;

  let penalty = 0;
  // Salt counts twice: how salty it is (per 100g) and how much of a day's salt one pack is,
  // because people eat the whole pack. 2000 mg is the daily sodium target.
  penalty += clamp((sodium / 2400) * 15, 0, 15);
  if (nut.sodium_mg != null) penalty += clamp((nut.sodium_mg / 2000) * 35, 0, 35);
  if (sat != null) penalty += clamp((sat / 12) * 25, 0, 25);
  if (energy != null) penalty += clamp(((energy - 1200) / 1200) * 15, 0, 15);
  const sugars = per100g(n, nut.sugars_g);
  if (sugars != null) penalty += clamp((sugars / 22.5) * 10, 0, 10);
  const protein = per100g(n, nut.protein_g);
  const bonus = protein != null ? clamp((protein / 15) * 10, 0, 10) : 0;
  return Math.round(clamp(100 - penalty + bonus));
}

/** Value score 0-100: cheap per 100g scores high. Min-max scaled across the list. */
function valueScores(list: Noodle[]): Map<string, number | null> {
  const prices = list.map(pricePer100g).filter((x): x is number => x != null);
  const lo = Math.min(...prices);
  const hi = Math.max(...prices);
  const out = new Map<string, number | null>();
  for (const n of list) {
    const p = pricePer100g(n);
    if (p == null) out.set(n.id, null);
    else if (hi === lo) out.set(n.id, 100);
    else {
      // log scale so one luxury bowl doesn't squash everything else
      const t = (Math.log(p) - Math.log(lo)) / (Math.log(hi) - Math.log(lo));
      out.set(n.id, Math.round(100 - t * 100));
    }
  }
  return out;
}

export function scoreAll(list: Noodle[], w: Weights): ScoredNoodle[] {
  const values = valueScores(list);
  return list.map((n) => {
    const taste = n.taste_rating != null ? Math.round((n.taste_rating / 5) * 100) : null;
    const value = values.get(n.id) ?? null;
    const health = healthScore(n);

    // Weighted mean. A missing dimension counts as a neutral 50, so one great known score
    // can't carry an item with no other data to the top (and a gap doesn't zero it either).
    const parts: [number | null, number][] = [
      [taste, w.taste],
      [value, w.value],
      [health, w.health],
    ];
    let sum = 0;
    let wsum = 0;
    let known = 0;
    let missing = 0;
    for (const [s, wt] of parts) {
      if (wt <= 0) continue;
      if (s != null) known++;
      else missing++;
      sum += (s ?? NEUTRAL) * wt;
      wsum += wt;
    }
    const scores: Scores = {
      taste,
      value,
      health,
      overall: wsum > 0 && known > 0 ? Math.round(sum / wsum) : null,
      incomplete: missing > 0,
      pricePer100g: pricePer100g(n),
      unitPrice: unitPrice(n),
      cheapestAt: cheapest(n)?.store ?? null,
    };
    return { ...n, scores };
  });
}
