import { type Env, json, bad, limited } from '../_lib';
import { fromCron } from './_cron';
import { poke, pushKeys } from './_vapid';
import { dayId, dailyPick } from '../../../src/daily';
import noodles from '../../../src/data/noodles.json';

interface N { id: string; brand: string; name: string; taste_rating: number | null }

/**
 * 9pm "noodle of the night" for phones that asked for it. Called daily by a GitHub Action.
 * Runs at most once every 20 hours; picks the same noodle the app shows as Noodle of the day.
 */
export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  if (!(await fromCron(request, env))) return bad('Not allowed.', 401);
  if (await limited(env, 'push-nightly', 1, 20 * 3600)) return bad('Already sent today.', 429);
  const { pub, priv } = await pushKeys(env);
  const pool = (noodles as N[]).filter((n) => (n.taste_rating ?? 0) >= 4);
  const [n] = dailyPick(dayId(), 'notd', pool, 1);
  if (!n) return json({ ok: true, sent: 0 });
  const msg = { title: '🌙 Late-night noodle pick', body: `${n.brand.replace(/\s*\(.*\)/, '')} ${n.name.replace(/\s*\([^)]*\)/, '')}: ${n.taste_rating}/5 taste. Tap for a 10-minute upgrade.`, url: `/n/${n.id}` };
  const { results } = await env.DB.prepare('SELECT endpoint FROM push_subs WHERE nightly = 1').all<{ endpoint: string }>();
  let sent = 0;
  for (const s of results) {
    await env.DB.prepare('UPDATE push_subs SET msg = ? WHERE endpoint = ?').bind(JSON.stringify(msg), s.endpoint).run();
    const status = await poke(s.endpoint, pub, priv).catch(() => 0);
    if (status === 404 || status === 410) await env.DB.prepare('DELETE FROM push_subs WHERE endpoint = ?').bind(s.endpoint).run();
    else if (status >= 200 && status < 300) sent++;
  }
  return json({ ok: true, noodle: n.id, subs: results.length, sent });
};
