// Save today's per-store, per-pack prices for every ranked noodle into history/price-history.json,
// then write src/data/history.json for the app. Run after `npm run data && npm run catalog`.
// One snapshot per day; running twice on the same day replaces that day's snapshot.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const ranked = JSON.parse(readFileSync(join(root, 'src/data/noodles.json'), 'utf8'));
const compare = JSON.parse(readFileSync(join(root, 'src/data/compare.json'), 'utf8'));
const histPath = join(root, 'history/price-history.json');
const history = existsSync(histPath) ? JSON.parse(readFileSync(histPath, 'utf8')) : {};

const chain = (s) => (/^kmall\s*09/i.test(s) ? 'KMall09' : /^gong grocer/i.test(s) ? 'Gong Grocer' : /^tong li/i.test(s) ? 'Tong Li' : s);
const today = process.argv[2] ?? new Date().toLocaleDateString('en-CA', { timeZone: 'Australia/Sydney' });
const snap = {};
for (const n of ranked) {
  const best = {};
  const add = (store, price, count, inStock = true) => {
    if (!(price > 0) || !(count > 0) || !inStock) return;
    const per = Math.round((price / count) * 100) / 100;
    const s = chain(store);
    if (best[s] == null || per < best[s]) best[s] = per;
  };
  for (const c of compare[n.id] ?? []) add(c.store, c.price_aud, c.count, c.in_stock);
  for (const sp of n.store_prices ?? []) add(sp.store, sp.price_aud, sp.count);
  if (Object.keys(best).length) snap[n.id] = best;
}
// This week's flyer specials (refreshed by the Saturday task) count too.
try {
  const sp = JSON.parse(readFileSync(join(root, 'public/specials.json'), 'utf8'));
  for (const it of sp.items ?? []) {
    if (!it.id || !(it.price_aud > 0)) continue;
    const per = Math.round((it.price_aud / (it.count || 1)) * 100) / 100;
    const s = chain(it.store ?? 'Special');
    snap[it.id] ??= {};
    if (snap[it.id][s] == null || per < snap[it.id][s]) snap[it.id][s] = per;
  }
} catch { /* no specials file */ }
history[today] = snap;
writeFileSync(histPath, JSON.stringify(history, null, 1) + '\n');

// App shape: { id: { store: [[date, perPack], ...] } }, oldest first.
const out = {};
for (const d of Object.keys(history).sort()) {
  for (const [id, stores] of Object.entries(history[d])) {
    for (const [s, p] of Object.entries(stores)) ((out[id] ??= {})[s] ??= []).push([d, p]);
  }
}
writeFileSync(join(root, 'src/data/history.json'), JSON.stringify(out) + '\n');
console.log(`price snapshot ${today}: ${Object.keys(snap).length} noodles; ${Object.keys(history).length} snapshots in history`);
