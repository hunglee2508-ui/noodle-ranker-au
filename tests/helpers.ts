import type { Noodle, Nutrition } from '../src/types';

const NO_NUTRITION: Nutrition = { energy_kj: null, protein_g: null, fat_g: null, sat_fat_g: null, carbs_g: null, sugars_g: null, sodium_mg: null };

/** A made-up noodle for tests. Ids start with "test-" so no real shop prices get attached. */
export function noodle(over: Partial<Noodle> & { nutrition?: Partial<Nutrition> } = {}): Noodle {
  const { nutrition, ...rest } = over;
  return {
    id: 'test-1',
    brand: 'Test Brand',
    name: 'Test Noodle',
    origin: 'KR',
    format: 'packet',
    net_weight_g: 100,
    price_aud: null,
    multipack: null,
    stores: [],
    store_prices: [],
    price_source: null,
    nutrition_per_pack: { ...NO_NUTRITION, ...nutrition },
    nutrition_source: null,
    taste_rating: null,
    rating_source: null,
    spice: 0,
    style: 'soup',
    flavour: null,
    vegetarian: null,
    notes: '',
    confidence: 'high',
    ...rest,
  };
}
