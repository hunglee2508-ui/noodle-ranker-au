import { type Env, json, bad, limited } from '../_lib';
import { fromCron } from './_cron';
import { poke, pushKeys } from './_vapid';
import { deliver, parsePrefs } from './_deliver';

interface Specials { updated: string; items: { id: string; store: string; price_aud: number; count: number }[] }

/**
 * Called by a GitHub Action at 8 am Sydney time.
 * 1. Wakes every phone whose alert was held overnight by quiet hours.
 * 2. On Sundays, sends the weekly roundup: how many saved noodles are on special this week.
 */
export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  if (!(await fromCron(request, env))) return bad('Not allowed.', 401);
  if (await limited(env, 'push-morning', 1, 20 * 3600)) return bad('Already ran this morning.', 429);
  const { pub, priv } = await pushKeys(env);
  let released = 0, digests = 0;
  const { results: waiting } = await env.DB.prepare('SELECT endpoint FROM push_subs WHERE pending = 1').all<{ endpoint: string }>();
  for (const s of waiting) {
    await env.DB.prepare('UPDATE push_subs SET pending = 0 WHERE endpoint = ?').bind(s.endpoint).run();
    const status = await poke(s.endpoint, pub, priv).catch(() => 0);
    if (status === 404 || status === 410) await env.DB.prepare('DELETE FROM push_subs WHERE endpoint = ?').bind(s.endpoint).run();
    else if (status >= 200 && status < 300) released++;
  }
  const sunday = new Intl.DateTimeFormat('en-AU', { timeZone: 'Australia/Sydney', weekday: 'short' }).format(new Date()) === 'Sun';
  if (sunday) {
    const sp = (await (await env.ASSETS.fetch(new URL('/specials.json', request.url))).json()) as Specials;
    const deal = new Map(sp.items.filter((i) => i.price_aud > 0).map((i) => [`r-${i.id}`, i]));
    const { results } = await env.DB.prepare('SELECT endpoint, watch, prefs FROM push_subs').all<{ endpoint: string; watch: string; prefs: string | null }>();
    for (const s of results) {
      const prefs = parsePrefs(s.prefs);
      if (!prefs.digest) continue;
      const hits = (JSON.parse(s.watch) as { k: string; t: string }[]).filter((w) => deal.has(w.k));
      if (!hits.length) continue;
      const cheapest = hits.map((h) => ({ h, d: deal.get(h.k)! })).sort((a, b) => a.d.price_aud / a.d.count - b.d.price_aud / b.d.count)[0];
      const msg = {
        title: '🗞️ Your noodle week',
        body: hits.length === 1
          ? `${hits[0].t} is on special this week at ${cheapest.d.store}.`
          : `${hits.length} of your noodles are on special this week. Best deal: ${cheapest.h.t} at $${(cheapest.d.price_aud / cheapest.d.count).toFixed(2)} a pack.`,
        url: '/?notifs=1', tag: 'noodle-digest',
      };
      // Sent at 8 am, so quiet hours never hold it.
      const status = await deliver(env, s.endpoint, { ...prefs, quiet: false }, msg, pub, priv);
      if (status >= 200 && status < 300) digests++;
    }
  }
  return json({ ok: true, released, digests, sunday });
};
