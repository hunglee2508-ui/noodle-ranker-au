import { type Env, json, bad, limited } from '../_lib';
import { poke, pushKeys } from './_vapid';

interface Specials { updated: string; items: { id: string; store: string; price_aud: number; count: number }[] }

/**
 * Called by a GitHub Action after the specials and the weekly shelf prices are published. No secret needed:
 * it only sends news each phone has not had yet, and runs at most once every 10 minutes.
 * For every phone that turned on deal alerts: if a watched noodle is on special, or its shelf
 * price dropped 5% or more at a shop, and we have not told them yet, store the message and wake the phone.
 */
export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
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
  const { results } = await env.DB.prepare('SELECT endpoint, watch, sent FROM push_subs').all<{ endpoint: string; watch: string; sent: string }>();
  let sent = 0, gone = 0;
  for (const s of results) {
    const watch = JSON.parse(s.watch) as { k: string; t: string }[];
    const already = new Set(JSON.parse(s.sent) as string[]);
    const hits = watch.filter((w) => deal.has(w.k) && !already.has(`${w.k}@${sp.updated}`));
    const dropHits = watch.filter((w) => drops.has(w.k) && !deal.has(w.k) && !already.has(`drop:${w.k}@${drops.get(w.k)!.date}`));
    if (!hits.length && !dropHits.length) continue;
    let msg: { title: string; body: string; url: string; tag: string };
    if (hits.length + dropHits.length > 1) {
      const names = [...hits, ...dropHits].map((h) => h.t);
      msg = { title: '🏷️ Price news on your noodles', body: `${names.length} of your saved noodles are cheaper now: ${names.slice(0, 3).join(', ')}${names.length > 3 ? '…' : ''}`, url: '/?notifs=1', tag: 'noodle-deals' };
    } else if (hits.length) {
      const first = deal.get(hits[0].k)!;
      msg = { title: '🍜 Noodle deal', body: `${hits[0].t} is $${(first.price_aud / first.count).toFixed(2)} a pack at ${first.store} this week.`, url: `/n/${hits[0].k.slice(2)}`, tag: 'noodle-deals' };
    } else {
      const d = drops.get(dropHits[0].k)!;
      msg = { title: '📉 Price drop', body: `${dropHits[0].t} dropped to $${d.now.toFixed(2)} at ${d.store} (was $${d.was.toFixed(2)}).`, url: `/n/${dropHits[0].k.slice(2)}`, tag: 'noodle-deals' };
    }
    const nextSent = [...already, ...hits.map((h) => `${h.k}@${sp.updated}`), ...dropHits.map((h) => `drop:${h.k}@${drops.get(h.k)!.date}`)].slice(-300);
    await env.DB.prepare('UPDATE push_subs SET msg = ?, sent = ? WHERE endpoint = ?').bind(JSON.stringify(msg), JSON.stringify(nextSent), s.endpoint).run();
    const status = await poke(s.endpoint, pub, priv).catch(() => 0);
    if (status === 404 || status === 410) { gone++; await env.DB.prepare('DELETE FROM push_subs WHERE endpoint = ?').bind(s.endpoint).run(); }
    else if (status >= 200 && status < 300) sent++;
  }
  return json({ ok: true, week: sp.updated, subs: results.length, sent, gone });
};
