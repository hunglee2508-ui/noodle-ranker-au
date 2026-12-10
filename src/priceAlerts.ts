import historyData from './data/history.json';

/** Price news about noodles you saved or put on your list, worked out on the phone (no account needed). */
export interface PriceAlert { id: string; kind: 'deal' | 'drop' | 'rise' | 'target'; k: string; store: string; now: number; was: number | null; created: number }

interface Specials { updated: string; items: { id: string; store: string; price_aud: number; count?: number; note?: string }[] }
const history = historyData as unknown as Record<string, Record<string, [string, number][]>>;

const day = (iso: string) => Date.parse(`${iso}T09:00:00+11:00`) || Date.now();

export interface Opts { deals: boolean; rises: boolean; targets: Record<string, number>; cheapest: (id: string) => { price: number; store: string } | null }

export function priceAlerts(specials: Specials | null, watch: string[], o: Opts): PriceAlert[] {
  const ids = new Set(watch.filter((k) => k.startsWith('r-')).map((k) => k.slice(2)));
  const out: PriceAlert[] = [];
  // A price target you set was reached (shown even with deals off: you asked for it).
  for (const [k, max] of Object.entries(o.targets)) {
    const c = k.startsWith('r-') ? o.cheapest(k.slice(2)) : null;
    if (c && c.price <= max + 0.001) out.push({ id: `target:${k}@${max}@${c.price.toFixed(2)}`, kind: 'target', k, store: c.store, now: c.price, was: max, created: Date.now() });
  }
  if (!o.deals) return out;
  // On special this week.
  for (const s of specials?.items ?? []) {
    if (!ids.has(s.id) || !(s.price_aud > 0)) continue;
    const count = s.count && s.count > 0 ? s.count : 1;
    const wasTotal = Number(/was \$?([\d.]+)/i.exec(s.note ?? '')?.[1]);
    out.push({
      id: `deal:${s.id}@${s.store}@${specials!.updated}`, kind: 'deal', k: `r-${s.id}`, store: s.store,
      now: s.price_aud / count, was: wasTotal > 0 ? wasTotal / count : null, created: day(specials!.updated),
    });
  }
  // Shelf price moved since the last check (5% or more).
  for (const id of ids) {
    for (const [store, pts] of Object.entries(history[id] ?? {})) {
      if (pts.length < 2) continue;
      const [d, now] = pts[pts.length - 1], [, was] = pts[pts.length - 2];
      if (!(was > 0) || Math.abs(now - was) / was < 0.05) continue;
      if (now > was && !o.rises) continue;
      out.push({ id: `${now < was ? 'drop' : 'rise'}:${id}@${store}@${d}`, kind: now < was ? 'drop' : 'rise', k: `r-${id}`, store, now, was, created: day(d) });
    }
  }
  return out.sort((a, b) => b.created - a.created).slice(0, 30);
}
