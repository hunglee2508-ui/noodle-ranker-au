import { type Env, json, bad, limited } from '../_lib';
import { poke, pushKeys } from './_vapid';

interface Specials { updated: string; items: { id: string; store: string; price_aud: number; count: number }[] }

/**
 * Called weekly by a GitHub Action after the specials are published. No secret needed:
 * it only sends news each phone has not had yet, and runs at most once every 10 minutes.
 * For every phone that turned on deal alerts: if a watched noodle is on special and we have
 * not told them yet this week, store the message and wake the phone.
 */
export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  if (await limited(env, 'push-run', 1, 600)) return bad('Already ran in the last 10 minutes.', 429);
  const { pub, priv } = await pushKeys(env);
  const sp = (await (await env.ASSETS.fetch(new URL('/specials.json', request.url))).json()) as Specials;
  const deal = new Map(sp.items.filter((i) => i.price_aud > 0).map((i) => [`r-${i.id}`, i]));
  const { results } = await env.DB.prepare('SELECT endpoint, watch, sent FROM push_subs').all<{ endpoint: string; watch: string; sent: string }>();
  let sent = 0, gone = 0;
  for (const s of results) {
    const watch = JSON.parse(s.watch) as { k: string; t: string }[];
    const already = new Set(JSON.parse(s.sent) as string[]);
    const hits = watch.filter((w) => deal.has(w.k) && !already.has(`${w.k}@${sp.updated}`));
    if (!hits.length) continue;
    const first = deal.get(hits[0].k)!;
    const msg = hits.length === 1
      ? { title: '🍜 Noodle deal', body: `${hits[0].t} is $${(first.price_aud / first.count).toFixed(2)} a pack at ${first.store} this week.`, url: `/n/${hits[0].k.slice(2)}` }
      : { title: '🍜 Noodle deals', body: `${hits.length} of your saved noodles are on special: ${hits.slice(0, 3).map((h) => h.t).join(', ')}${hits.length > 3 ? '…' : ''}`, url: '/?specials=1' };
    const nextSent = [...already, ...hits.map((h) => `${h.k}@${sp.updated}`)].slice(-300);
    await env.DB.prepare('UPDATE push_subs SET msg = ?, sent = ? WHERE endpoint = ?').bind(JSON.stringify(msg), JSON.stringify(nextSent), s.endpoint).run();
    const status = await poke(s.endpoint, pub, priv).catch(() => 0);
    if (status === 404 || status === 410) { gone++; await env.DB.prepare('DELETE FROM push_subs WHERE endpoint = ?').bind(s.endpoint).run(); }
    else if (status >= 200 && status < 300) sent++;
  }
  return json({ ok: true, week: sp.updated, subs: results.length, sent, gone });
};
