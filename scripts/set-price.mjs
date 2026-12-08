// Record a price you saw in-store or online. Writes to research/z-manual.json,
// which merges last and overrides earlier research. Then run `npm run data`.
//
// Usage:
//   node scripts/set-price.mjs <id> <price> [--multi <count> <price>] [--store "Coles"] [--src <url>]
// Example:
//   node scripts/set-price.mjs indomie-mi-goreng-original 0.95 --multi 5 3.80 --store Woolworths
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const file = join(root, 'research', 'z-manual.json');
const ids = new Set(JSON.parse(readFileSync(join(root, 'src/data/noodles.json'), 'utf8')).map((n) => n.id));

const [id, price, ...rest] = process.argv.slice(2);
if (!id || price === undefined) {
  console.error('usage: node scripts/set-price.mjs <id> <price> [--multi <count> <price>] [--store <name>] [--src <url>]');
  process.exit(1);
}
if (!ids.has(id)) {
  console.error(`unknown id "${id}". Check src/data/noodles.json for valid ids.`);
  process.exit(1);
}

const entry = { id, price_aud: Number(price), confidence: 'high', notes: `Price checked ${new Date().toISOString().slice(0, 10)}` };
for (let i = 0; i < rest.length; i++) {
  if (rest[i] === '--multi') { entry.multipack = { count: Number(rest[++i]), price_aud: Number(rest[++i]) }; }
  else if (rest[i] === '--store') { entry.stores = [rest[++i]]; }
  else if (rest[i] === '--src') { entry.price_source = rest[++i]; }
}

const list = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : [];
const idx = list.findIndex((x) => x.id === id);
if (idx >= 0) list[idx] = { ...list[idx], ...entry };
else list.push(entry);
writeFileSync(file, JSON.stringify(list, null, 2) + '\n');
console.log(`saved ${id} → $${entry.price_aud}. Run: npm run data`);
