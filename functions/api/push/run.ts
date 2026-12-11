import { type Env, json, bad, limited } from '../_lib';
import { fromCron } from './_cron';
import { pushKeys } from './_vapid';
import { deliver, parsePrefs } from './_deliver';

interface Specials { updated: string; items: { id: string; store: string; price_aud: number; count: number }[] }

/**
 * Called by a GitHub Action after the specials and the weekly shelf prices are published. No secret needed:
 * it only sends news each phone has not had yet, and runs at most once every 10 minutes.
 * For every phone that turned on deal alerts: if a watched noodle is on special, or its shelf
 * price dropped 5% or more at a shop, or it reached a price target they set, and we have not told them yet,
 * store the message and wake the phone (or hold it until 8 am during quiet hours).
 */
export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  if (!(await fromCron(request, env))) return bad('Not allowed.', 401);
  if (await limited(env, 'push-run', 1, 600)) return bad('Already ran in the last 10 minutes.', 429);
  const { pub, priv } = await pushKeys(env);
  const sp = (await (await env.ASSETS.fetch(new URL('/specials.json', request.url))).json()) as Specials;
  const deal = new Map(sp.items.filter((i) => i.price_aud > 0).map((i) => [`r-${i.id}`, i]));
  // Shelf prices that fell 5% or more at a shop since the previous weekly check.
  let hist: Record<string, Record<string, [string, number][]>> = {};
  try { hist = await (await env.ASSETS.fetch(new URL('/price-history.json', request.url))).json(); } catch { /* no history yet */ }
  const drops = new Map<string, { store: string; now: number; was: number; date: string }>();
  for (const [id, stores] of Object.entries(hist)) {
    for (const [store, pts] of Object.entries(stores)) {
      if (pts.length < 2) continue;
      const [date, now] = pts[pts.length - 1], [, was] = pts[pts.length - 2];
      if (!(was > 0) || (was - now) / was < 0.05) continue;
      const cur = drops.get(`r-${id}`);
      if (!cur || now < cur.now) drops.set(`r-${id}`, { store, now, was, date });
    }
  }
  // Cheapest known per-pack price for each noodle: this week's flyer or the latest shelf price.
  const cheapest = new Map<string, { price: number; store: string }>();
  const offer = (k: string, price: number, store: string) => { const c = cheapest.get(k); if (price > 0 && (!c || price < c.price)) cheapest.set(k, { price, store }); };
  for (const [k, d] of deal) offer(k, d.price_aud / (d.count || 1), d.store);
  for (const [id, stores] of Object.entries(hist)) for (const [store, pts] of Object.entries(stores)) if (pts.length) offer(`r-${id}`, pts[pts.length - 1][1], store);

  const { results } = await env.DB.prepare('SELECT endpoint, watch, sent, prefs, targets FROM push_subs')
    .all<{ endpoint: string; watch: string; sent: string; prefs: string | null; targets: string | null }>();
  let sent = 0, held = 0;
  for (const s of results) {
    const prefs = parsePrefs(s.prefs);
    const watch = prefs.deals ? (JSON.parse(s.watch) as { k: string; t: string }[]) : [];
    const already = new Set(JSON.parse(s.sent) as string[]);
    const hits = watch.filter((w) => deal.has(w.k) && !already.has(`${w.k}@${sp.updated}`));
    const dropHits = watch.filter((w) => drops.has(w.k) && !deal.has(w.k) && !already.has(`drop:${w.k}@${drops.get(w.k)!.date}`));
    // Price targets fire even with deal alerts off: the person asked for these.
    const targetHits = (JSON.parse(s.targets ?? '[]') as { k: string; t: string; max: number }[])
      .filter((x) => { const c = cheapest.get(x.k); return c && c.price <= x.max + 0.001 && !already.has(`target:${x.k}@${c.price.toFixed(2)}`); });
    if (!hits.length && !dropHits.length && !targetHits.length) continue;
    let msg: { title: string; body: string; url: string; tag: string };
    if (targetHits.length) {
      const x = targetHits[0], c = cheapest.get(x.k)!;
      msg = { title: '🎯 Price alert', body: `${x.t} is $${c.price.toFixed(2)} a pack at ${c.store}. You wanted $${x.max.toFixed(2)} or less.${targetHits.length + hits.length + dropHits.length > 1 ? ' More price news inside.' : ''}`, url: `/n/${x.k.slice(2)}`, tag: 'noodle-target' };
    } else if (hits.length + dropHits.length > 1) {
      const names = [...hits, ...dropHits].map((h) => h.t);
      msg = { title: '🏷️ Price news on your noodles', body: `${names.length} of your saved noodles are cheaper now: ${names.slice(0, 3).join(', ')}${names.length > 3 ? '…' : ''}`, url: '/?notifs=1', tag: 'noodle-deals' };
    } else if (hits.length) {
      const first = deal.get(hits[0].k)!;
      msg = { title: '🍜 Noodle deal', body: `${hits[0].t} is $${(first.price_aud / first.count).toFixed(2)} a pack at ${first.store} this week.`, url: `/n/${hits[0].k.slice(2)}`, tag: 'noodle-deals' };
    } else {
      const d = drops.get(dropHits[0].k)!;
      msg = { title: '📉 Price drop', body: `${dropHits[0].t} dropped to $${d.now.toFixed(2)} at ${d.store} (was $${d.was.toFixed(2)}).`, url: `/n/${dropHits[0].k.slice(2)}`, tag: 'noodle-deals' };
    }
    const nextSent = [...already, ...hits.map((h) => `${h.k}@${sp.updated}`), ...dropHits.map((h) => `drop:${h.k}@${drops.get(h.k)!.date}`),
      ...targetHits.map((x) => `target:${x.k}@${cheapest.get(x.k)!.price.toFixed(2)}`)].slice(-300);
    await env.DB.prepare('UPDATE push_subs SET sent = ? WHERE endpoint = ?').bind(JSON.stringify(nextSent), s.endpoint).run();
    const status = await deliver(env, s.endpoint, prefs, msg, pub, priv);
    if (status === -1) held++; else if (status >= 200 && status < 300) sent++;
  }
  return json({ ok: true, week: sp.updated, subs: results.length, sent, held });
};
