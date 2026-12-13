// Merge research/*.json into src/data/noodles.json, normalise fields, print a coverage report.
// Usage: node scripts/merge-research.mjs
import { readFileSync, writeFileSync, readdirSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dir = join(root, 'research');
const NUT_KEYS = ['energy_kj', 'protein_g', 'fat_g', 'sat_fat_g', 'carbs_g', 'sugars_g', 'sodium_mg'];
// Rechecks of single listings by url (research/checks/price-checks.json), applied last:
// new price, pack count and special, or dead: true for a listing the store has removed.
const checksPath = join(dir, 'checks', 'price-checks.json');
const CHECKS = existsSync(checksPath) ? JSON.parse(readFileSync(checksPath, 'utf8')) : {};
function applyChecks(list) {
  const out = [];
  for (const sp of list) {
    const c = sp.url ? CHECKS[sp.url] : null;
    if (c?.dead) continue;
    if (c) {
      if (num(c.price_aud) > 0) sp.price_aud = c.price_aud;
      if (num(c.count) > 0) sp.count = c.count;
      if (typeof c.on_special === 'boolean') sp.on_special = c.on_special;
      if (c.checked) sp.checked = c.checked;
    }
    if (!out.some((x) => x.store === sp.store && x.count === sp.count)) out.push(sp);
  }
  return out;
}
// Keep one listing per store+pack size; valid entries only. Store names are also added to `stores`.
function mergeStorePrices(prev, next) {
  const out = [...(prev ?? [])];
  for (const sp of Array.isArray(next) ? next : []) {
    if (!sp?.store || !(sp.price_aud > 0)) continue;
    const e = { store: sp.store, price_aud: sp.price_aud, count: sp.count > 0 ? sp.count : 1,
      url: sp.url || null, checked: sp.checked || null, on_special: !!sp.on_special };
    const i = out.findIndex((x) => x.store === e.store && x.count === e.count);
    if (i >= 0) out[i] = e; else out.push(e);
  }
  return out;
}
const num = (x) => (typeof x === 'number' && Number.isFinite(x) ? x : null);

const files = existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith('.json')).sort() : [];
const byId = new Map();

for (const f of files) {
  let arr;
  try {
    arr = JSON.parse(readFileSync(join(dir, f), 'utf8'));
  } catch (e) {
    console.warn(`skip ${f}: ${e.message}`);
    continue;
  }
  for (const r of arr) {
    if (!r?.id) continue;
    // Partial records (gap-fill, manual prices) only patch fields of an existing noodle.
    if (!r.name) {
      const prev = byId.get(String(r.id));
      if (!prev) { console.warn(`skip partial ${r.id} in ${f}: no base record`); continue; }
      for (const [k, v] of Object.entries(r)) {
        if (k === 'id' || v == null || v === '') continue;
        if (k === 'nutrition_per_pack') {
          for (const nk of NUT_KEYS) if (num(v[nk]) != null) prev.nutrition_per_pack[nk] = v[nk];
        } else if (k === 'taste_rating') {
          if (num(v) != null) prev.taste_rating = Math.min(5, Math.max(0, v));
        } else if (k === 'store_prices') {
          prev.store_prices = mergeStorePrices(prev.store_prices, v);
        } else if (k === 'notes') {
          prev.notes = prev.notes ? `${prev.notes} ${v}` : v;
        } else prev[k] = v;
      }
      continue;
    }
    const nut = r.nutrition_per_pack ?? {};
    const item = {
      id: String(r.id),
      brand: r.brand ?? '',
      name: r.name,
      origin: r.origin ?? 'Unknown',
      format: ['packet', 'cup', 'bowl'].includes(r.format) ? r.format : 'packet',
      net_weight_g: num(r.net_weight_g),
      price_aud: num(r.price_aud),
      multipack:
        r.multipack && num(r.multipack.count) && num(r.multipack.price_aud)
          ? { count: r.multipack.count, price_aud: r.multipack.price_aud }
          : null,
      stores: Array.isArray(r.stores) ? r.stores : [],
      store_prices: mergeStorePrices([], r.store_prices),
      price_source: r.price_source || null,
      nutrition_per_pack: Object.fromEntries(NUT_KEYS.map((k) => [k, num(nut[k])])),
      nutrition_source: r.nutrition_source || null,
      taste_rating: num(r.taste_rating) != null ? Math.min(5, Math.max(0, r.taste_rating)) : null,
      rating_source: r.rating_source || null,
      spice: Math.min(5, Math.max(0, Math.round(num(r.spice) ?? 0))),
      vegetarian: typeof r.vegetarian === 'boolean' ? r.vegetarian : null,
      style: r.style ?? null,
      flavour: r.flavour ?? null,
      notes: r.notes ?? '',
      confidence: ['high', 'medium', 'low'].includes(r.confidence) ? r.confidence : 'low',
    };
    // Later files (e.g. gap-fill) override earlier ones field by field when they have a value.
    const prev = byId.get(item.id);
    if (prev) {
      for (const [k, v] of Object.entries(item)) {
        if (k === 'nutrition_per_pack') {
          for (const nk of NUT_KEYS) if (v[nk] != null) prev.nutrition_per_pack[nk] = v[nk];
        } else if (v != null && v !== '' && !(Array.isArray(v) && v.length === 0)) prev[k] = v;
      }
    } else byId.set(item.id, item);
  }
}

// Every store with a listed price counts as a place to buy it.
for (const n of byId.values()) {
  n.store_prices = applyChecks(n.store_prices);
  // The headline price comes from price_source; take the recheck of that same listing too.
  const pc = n.price_source ? CHECKS[n.price_source] : null;
  if (pc && !pc.dead && num(pc.price_aud) > 0) {
    const cnt = num(pc.count) > 0 ? pc.count : null;
    if (n.multipack && (cnt == null || cnt === n.multipack.count)) n.multipack.price_aud = pc.price_aud;
    else if (!n.multipack && n.price_aud != null && (cnt == null || cnt === 1)) n.price_aud = pc.price_aud;
  }
  for (const sp of n.store_prices) if (!n.stores.includes(sp.store)) n.stores.push(sp.store);
}

// Heat (0-5), diet flags and pack cooking instructions, researched per noodle.
const extraDir = join(root, 'research', 'extra');
const dietFiles = existsSync(extraDir) ? readdirSync(extraDir).filter((f) => /^diet-cook.*\.json$/.test(f)).sort() : [];
if (dietFiles.length) {
  const diet = Object.assign({}, ...dietFiles.map((f) => JSON.parse(readFileSync(join(extraDir, f), 'utf8'))));
  for (const n of byId.values()) {
    const d = diet[n.id];
    if (!d) continue;
    if (typeof d.heat === 'number') n.spice = Math.min(5, Math.max(0, Math.round(d.heat)));
    if (n.vegetarian == null && typeof d.vegetarian === 'boolean') n.vegetarian = d.vegetarian;
    n.vegan = typeof d.vegan === 'boolean' ? d.vegan : null;
    n.halal = typeof d.halal === 'boolean' ? d.halal : null;
    n.msg = typeof d.msg === 'boolean' ? d.msg : null;
    n.gluten_free = typeof d.gluten_free === 'boolean' ? d.gluten_free : null;
    n.cook = { water_ml: d.water_ml ?? null, minutes: d.cook_min ?? null, method: d.method ?? 'none', steps: d.steps ?? '', source: d.source ?? null };
  }
}

// Drop stubs with no usable data at all.
const out = [...byId.values()].filter(
  (n) => n.price_aud != null || n.multipack || n.store_prices.length > 0 || n.taste_rating != null || n.nutrition_per_pack.sodium_mg != null,
);

writeFileSync(join(root, 'src/data/noodles.json'), JSON.stringify(out, null, 2) + '\n');

const c = (pred) => out.filter(pred).length;
console.log(`files: ${files.join(', ')}`);
console.log(`noodles: ${out.length} (dropped ${byId.size - out.length} empty stubs)`);
console.log(`price:     ${c((n) => n.price_aud != null || n.multipack || n.store_prices.length)}`);
console.log(`store px:  ${c((n) => n.store_prices.length)} noodles, ${out.reduce((a, n) => a + n.store_prices.length, 0)} listings`);
console.log(`weight:    ${c((n) => n.net_weight_g != null)}`);
console.log(`sodium:    ${c((n) => n.nutrition_per_pack.sodium_mg != null)}`);
console.log(`full nut:  ${c((n) => NUT_KEYS.every((k) => n.nutrition_per_pack[k] != null))}`);
console.log(`rating:    ${c((n) => n.taste_rating != null)}`);
const gaps = out.filter((n) => (n.price_aud == null && !n.multipack && !n.store_prices.length) || n.nutrition_per_pack.sodium_mg == null || n.taste_rating == null);
console.log(`\ngaps (${gaps.length}):`);
for (const n of gaps) {
  const miss = [];
  if (n.price_aud == null && !n.multipack && !n.store_prices.length) miss.push('price');
  if (n.nutrition_per_pack.sodium_mg == null) miss.push('nutrition');
  if (n.taste_rating == null) miss.push('rating');
  console.log(`  ${n.id}: ${miss.join(', ')}`);
}
