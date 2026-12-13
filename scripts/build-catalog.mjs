// Merge research/cat-*.json (store listings) into src/data/catalog.json:
// one entry per product (brand + name + weight), with every store offer and the best photo.
// Usage: node scripts/build-catalog.mjs
import { readFileSync, writeFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { execSync } from 'node:child_process';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PHOTO_OVERRIDES } from './photo-overrides.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dir = join(root, 'research');

// Different spellings of the same brand.
const BRAND_ALIASES = {
  'kang shi fu': 'Master Kong', 'kangshifu': 'Master Kong', 'master kong': 'Master Kong', '康师傅': 'Master Kong',
  'nong shim': 'Nongshim', 'nongshim': 'Nongshim', 'samyang': 'Samyang', 'ottogi': 'Ottogi', 'paldo': 'Paldo',
  'indomie': 'Indomie', 'mama': 'Mama', 'nissin': 'Nissin', 'maggi': 'Maggi', 'uni-president': 'Uni-President',
  'uni president': 'Uni-President', 'tong-yi': 'Uni-President', 'tang daren': 'Tang Daren', 'jinmailang': 'Jinmailang',
  'jml': 'Jinmailang', 'baixiang': 'Baixiang', 'bai xiang': 'Baixiang', 'mykuali': 'MyKuali', 'my kuali': 'MyKuali',
  'mi sedaap': 'Mi Sedaap', 'sapporo ichiban': 'Sapporo Ichiban', 'wei lih': 'Wei Lih', 'weilih': 'Wei Lih',
  'wei-lih': 'Wei Lih', 'white elephant': 'Baixiang', 'yumyum': 'Yum Yum', 'yum yum': 'Yum Yum', 'kang shi fu/master kong': 'Master Kong', 'master kong/kang shi fu': 'Master Kong', 'haohuanluo': 'Haohuanluo', 'a-sha': 'A-Sha', 'ksf': 'Master Kong', 'otoki': 'Ottogi', 'indo mie': 'Indomie', 'asha': 'A-Sha', 'prima taste': 'Prima Taste', 'acecook': 'Acecook', 'vifon': 'Vifon',
};
// Same brand written with different spacing/case (e.g. "Zha Zha Hui" vs "Zhazhahui") collapses to the first spelling seen.
const seenBrands = new Map();
const normBrand = (b) => {
  const raw = String(b ?? 'Other').trim();
  const k = raw.toLowerCase();
  if (BRAND_ALIASES[k]) return BRAND_ALIASES[k];
  const compact = k.replace(/[\s\-_.]/g, '');
  if (!seenBrands.has(compact)) {
    const display = raw === raw.toUpperCase() && raw.length > 3 ? k.replace(/\b\w/g, (c) => c.toUpperCase()) : raw.replace(/\b\w/g, (c) => c.toUpperCase());
    seenBrands.set(compact, display);
  }
  return seenBrands.get(compact);
};
const slug = (s) => String(s).toLowerCase().normalize('NFKD').replace(/[^\w\s-]/g, '').trim().replace(/[\s_]+/g, '-').replace(/-+/g, '-');
const num = (x) => (typeof x === 'number' && Number.isFinite(x) ? x : null);
const goodImage = (u) => typeof u === 'string' && /^https:\/\//.test(u) && !/placeholder|no[-_]?image/i.test(u);

const ranked = JSON.parse(readFileSync(join(root, 'src/data/noodles.json'), 'utf8'));
const rankedKey = new Map(ranked.map((n) => [slug(`${normBrand(n.brand)} ${n.name}`), n.id]));

const files = readdirSync(dir).filter((f) => /^cat-.*\.json$/.test(f)).sort();
// Rechecks of single listings by url (research/checks/price-checks.json): new price, pack count,
// special and stock, or dead: true for a listing the store has removed.
const checksPath = join(dir, 'checks', 'price-checks.json');
const CHECKS = existsSync(checksPath) ? JSON.parse(readFileSync(checksPath, 'utf8')) : {};
let deadSkipped = 0, rechecked = 0;
const deadPics = []; // photos of removed listings, still fine as pack shots
const byKey = new Map();
let listings = 0;

// When each source file was last refreshed: its last git commit, else its file time.
const fileDate = (f) => {
  try { const d = execSync(`git log -1 --format=%cs -- "research/${f}"`, { cwd: root, stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(); if (d) return d; } catch { /* not a repo */ }
  return statSync(join(dir, f)).mtime.toISOString().slice(0, 10);
};

for (const f of files) {
  const checkedOn = fileDate(f);
  let arr;
  try { arr = JSON.parse(readFileSync(join(dir, f), 'utf8')); } catch (e) { console.warn(`skip ${f}: ${e.message}`); continue; }
  for (const r of arr) {
    if (!r?.name || !(num(r.price_aud) > 0)) continue;
    listings++;
    const brand = normBrand(r.brand);
    const name = String(r.name).replace(new RegExp(`^${brand}\\s+`, 'i'), '').trim();
    const weight = num(r.net_weight_g);
    const key = slug(`${brand} ${name}`) + (weight ? `-${Math.round(weight)}g` : '');
    const offer = {
      store: r.store ?? 'Unknown',
      price_aud: r.price_aud,
      checked: r.checked ?? checkedOn,
      count: num(r.pack_count) && r.pack_count > 0 ? r.pack_count : 1,
      url: r.url ?? null,
      on_special: !!r.on_special,
      in_stock: r.in_stock !== false && r.available !== false,
    };
    const chk = offer.url ? CHECKS[offer.url] : null;
    if (chk?.dead) {
      deadSkipped++;
      if (goodImage(r.image)) deadPics.push({ brand, name, format: ['packet', 'cup', 'bowl'].includes(r.format) ? r.format : 'packet', image: r.image });
      continue;
    }
    if (chk) {
      rechecked++;
      if (num(chk.price_aud) > 0) offer.price_aud = chk.price_aud;
      if (num(chk.count) > 0) offer.count = chk.count;
      if (typeof chk.on_special === 'boolean') offer.on_special = chk.on_special;
      if (typeof chk.in_stock === 'boolean') offer.in_stock = chk.in_stock;
      if (chk.checked) offer.checked = chk.checked;
    }
    const prev = byKey.get(key);
    if (prev) {
      if (!prev.offers.some((o) => o.store === offer.store && o.count === offer.count && o.price_aud === offer.price_aud)) prev.offers.push(offer);
      if (!prev.image && goodImage(r.image)) prev.image = r.image;
      prev.flavour ??= r.flavour ?? null;
      prev.origin ??= r.origin ?? null;
    } else {
      byKey.set(key, {
        id: key,
        brand,
        name,
        flavour: r.flavour ?? null,
        origin: r.origin ?? null,
        format: ['packet', 'cup', 'bowl'].includes(r.format) ? r.format : 'packet',
        net_weight_g: weight,
        image: goodImage(r.image) ? r.image : null,
        offers: [offer],
        ranked_id: rankedKey.get(slug(`${brand} ${name}`)) ?? null,
      });
    }
  }
}

// Some shops list a multipack as one item without saying how many are in it ($10.99 for "one" packet).
// Flag those so per-pack prices and "cheapest" ignore them; the listing still shows with its total price.
for (const p of byKey.values()) for (const o of p.offers) {
  if (o.count === 1 && p.format === 'packet' && o.price_aud > 4.5) o.multi_unknown = true; else delete o.multi_unknown;
}

const out = [...byKey.values()].sort((a, b) => a.brand.localeCompare(b.brand) || a.name.localeCompare(b.name));
writeFileSync(join(root, 'src/data/catalog.json'), JSON.stringify(out, null, 1) + '\n');

const brands = new Map();
for (const p of out) brands.set(p.brand, (brands.get(p.brand) ?? 0) + 1);
console.log(`files: ${files.join(', ')}`);
console.log(`rechecked: ${rechecked}, dead listings dropped: ${deadSkipped}`);
console.log(`listings: ${listings} -> products: ${out.length}, with photo: ${out.filter((p) => p.image).length}, linked to rankings: ${out.filter((p) => p.ranked_id).length}`);
console.log('brands:', [...brands.entries()].sort((a, b) => b[1] - a[1]).map(([b, c]) => `${b} ${c}`).join(', '));

// Photo for each ranked noodle: best catalog match by brand + name word overlap.
const words = (s) => new Set(slug(s).split('-').filter((w) => w.length > 1 && !['noodle', 'noodles', 'instant', 'flavour', 'flavor', 'pack', 'ramen', 'cup', 'the'].includes(w)));
const byName = (a, b) => a.brand.localeCompare(b.brand) || a.name.localeCompare(b.name);
const photoPool = [...out, ...deadPics].sort(byName);
const photos = {};
for (const n of ranked) {
  const brand = normBrand(n.brand);
  const want = words(n.name);
  let bestScore = 0, bestImg = null;
  for (const p of photoPool) {
    if (!p.image || p.brand !== brand) continue;
    const have = words(p.name);
    const inter = [...want].filter((w) => have.has(w)).length;
    const score = inter / Math.max(1, Math.min(want.size, have.size)) + (n.format === p.format ? 0.1 : 0);
    if (score > bestScore) { bestScore = score; bestImg = p.image; }
  }
  if (bestScore >= 0.6) photos[n.id] = bestImg;
  const o = PHOTO_OVERRIDES[n.id];
  if (o) {
    const hit = photoPool.find((p) => p.image && p.brand.toLowerCase().includes(o[0].toLowerCase()) && p.name === o[1]);
    if (hit) photos[n.id] = hit.image; else console.warn('override miss', n.id);
  }
}
// Price comparison: every catalog listing that is the same noodle (brand, format, name, weight).
const compare = {};
for (const n of ranked) {
  const brand = normBrand(n.brand);
  const want = words(n.name);
  const rows = [];
  for (const p of out) {
    if (p.brand !== brand) continue;
    if (n.format && p.format && n.format !== p.format) continue;
    if (n.net_weight_g && p.net_weight_g && Math.abs(n.net_weight_g - p.net_weight_g) / n.net_weight_g > 0.25) continue;
    const have = words(p.name);
    const inter = [...want].filter((w) => have.has(w)).length;
    const score = inter / Math.max(1, want.size) * (want.size >= 5 ? 1.25 : 1);
    const exact = PHOTO_OVERRIDES[n.id] && p.name === PHOTO_OVERRIDES[n.id][1];
    if (score < 1 && !exact && p.ranked_id !== n.id) continue;
    // Words the catalog name has that the ranked name lacks usually mean another flavour.
    const extra = [...have].filter((w) => !want.has(w) && !/^\d|^x$|^g$|^(bag|bags|packet|packets|soup|korean|value|multipack|family|of|and|with)$/.test(w));
    if (extra.length > 0 && !exact) continue;
    // Asian Pantry lists multipacks as one item; skip listings that can't be a single pack.
    const bad = (o) => o.count === 1 && o.price_aud > 3.5 && p.format === 'packet';
    for (const o of p.offers.filter((o) => !bad(o))) rows.push({ store: o.store, price_aud: o.price_aud, count: o.count, url: o.url ?? null, on_special: !!o.on_special, in_stock: o.in_stock !== false, listing: p.name, checked: o.checked ?? null });
  }
  if (rows.length) compare[n.id] = rows;
}
writeFileSync(join(root, 'src/data/compare.json'), JSON.stringify(compare, null, 1) + '\n');
const multi = Object.values(compare).filter((r) => new Set(r.map((x) => x.store)).size > 1).length;
console.log(`price compare: ${Object.keys(compare).length} ranked noodles with catalog prices, ${multi} at 2+ stores`);

// Direct pack-shot links found by hand for noodles no catalog listing covers.
const extraDir = join(root, 'research', 'extra');
if (existsSync(extraDir)) for (const f of readdirSync(extraDir).filter((x) => /^photos.*\.json$/.test(x))) {
  for (const [id, url] of Object.entries(JSON.parse(readFileSync(join(extraDir, f), 'utf8')))) if (!photos[id] && typeof url === 'string' && url.startsWith('https://')) photos[id] = url;
}
// Hand-checked fixes: replace a wrongly matched photo, or drop it (null) when no right one was found.
if (existsSync(extraDir)) for (const f of readdirSync(extraDir).filter((x) => /^photo-fix.*\.json$/.test(x)).sort()) {
  for (const [id, url] of Object.entries(JSON.parse(readFileSync(join(extraDir, f), 'utf8')))) {
    if (url === null) delete photos[id];
    else if (typeof url === 'string' && url.startsWith('https://')) photos[id] = url;
  }
}
writeFileSync(join(root, 'src/data/photos.json'), JSON.stringify(photos, null, 1) + '\n');
console.log(`ranked noodles with a photo: ${Object.keys(photos).length}/${ranked.length}`);
