// Merge research/feed-*.json (Instagram posts, YouTube videos) into src/data/feed.json, newest first.
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dir = join(root, 'research');
const seen = new Map();
for (const f of readdirSync(dir).filter((f) => /^feed-.*\.json$/.test(f))) {
  for (const p of JSON.parse(readFileSync(join(dir, f), 'utf8'))) {
    if (!p?.url || !Array.isArray(p.tags)) continue;
    const prev = seen.get(p.url);
    if (prev) prev.tags = [...new Set([...prev.tags, ...p.tags])];
    else seen.set(p.url, { ...p, tags: [...new Set(p.tags.map((t) => String(t).toLowerCase()))] });
  }
}
const out = [...seen.values()].sort((a, b) => (b.published ?? '').localeCompare(a.published ?? ''));
writeFileSync(join(root, 'src/data/feed.json'), JSON.stringify(out, null, 1) + '\n');
console.log(`feed: ${out.length} posts, newest ${out[0]?.published}`);
