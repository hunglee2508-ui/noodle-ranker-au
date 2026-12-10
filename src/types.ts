export type Format = 'packet' | 'cup' | 'bowl';
export type Style = 'soup' | 'dry' | 'stir-fry' | 'snack';

export interface Nutrition {
  energy_kj: number | null;
  protein_g: number | null;
  fat_g: number | null;
  sat_fat_g: number | null;
  carbs_g: number | null;
  sugars_g: number | null;
  sodium_mg: number | null;
}

export interface StorePrice {
  store: string;
  price_aud: number;
  count: number; // packs in the listing
  url?: string | null;
  checked?: string | null;
  on_special?: boolean;
}

export interface Shop {
  name: string;
  area: string;
  kind: string;
  note: string;
  lat?: number; // approximate, suburb-level
  lng?: number;
  city?: string; // Sydney, Melbourne, ... (missing means Sydney)
  state?: string;
  url?: string;
}

export interface Noodle {
  id: string;
  brand: string;
  name: string;
  origin: string;
  format: Format;
  net_weight_g: number | null;
  price_aud: number | null;
  multipack: { count: number; price_aud: number } | null;
  stores: string[];
  store_prices: StorePrice[];
  price_source: string | null;
  nutrition_per_pack: Nutrition;
  nutrition_source: string | null;
  taste_rating: number | null;
  taste_from_community?: number; // taste comes from this many people's star ratings
  brand_en?: string; // English names; brand/name hold the picked language
  name_en?: string;
  brand_i18n?: Partial<Record<'zh' | 'vi' | 'ko', string>>;
  name_i18n?: Partial<Record<'zh' | 'vi' | 'ko', string>>;
  rating_source: string | null;
  spice: number;
  style: Style | null;
  flavour: string | null;
  vegetarian: boolean | null;
  vegan?: boolean | null;
  halal?: boolean | null;
  msg?: boolean | null; // true = contains added MSG (621)
  gluten_free?: boolean | null;
  cook?: { water_ml: number | null; minutes: number | null; method: 'boil' | 'boil_drain' | 'pour' | 'microwave' | 'none'; steps: string; source: string | null };
  notes: string;
  confidence: 'high' | 'medium' | 'low';
}

export interface Scores {
  taste: number | null; // 0-100
  value: number | null; // 0-100
  health: number | null; // 0-100
  overall: number | null; // 0-100, weighted; missing dimensions count as 50
  incomplete: boolean; // true if any weighted dimension had no data
  pricePer100g: number | null;
  unitPrice: number | null; // cheapest per-pack price (single, multipack or any store)
  cheapestAt: string | null;
}

export interface Weights {
  taste: number;
  value: number;
  health: number;
}

export type ScoredNoodle = Noodle & { scores: Scores };
