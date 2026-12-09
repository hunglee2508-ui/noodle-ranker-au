import { type Env, json, bad, body, currentUser, sameOrigin } from './_lib';

/** Community average star rating per noodle. */
export const onRequestGet: PagesFunction<Env> = async ({ env }) => {
  const { results } = await env.DB.prepare('SELECT noodle_key AS k, AVG(rating) AS avg, COUNT(*) AS n FROM checkins GROUP BY noodle_key').all<{ k: string; avg: number; n: number }>();
  const out: Record<string, [number, number]> = {};
  for (const r of results) out[r.k] = [Math.round(r.avg * 10) / 10, r.n];
  return json(out, 200, { 'cache-control': 'public, max-age=60' });
};

/** My rating for one noodle (latest replaces earlier). */
export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  if (!sameOrigin(request)) return bad('Bad origin', 403);
  const u = await currentUser(request, env);
  if (!u) return bad('Sign in first.', 401);
  const b = await body<{ key?: string; rating?: number }>(request);
  const key = (b?.key ?? '').slice(0, 120), rating = Math.round(Number(b?.rating));
  if (!/^[rp]-[\w-]+$/.test(key) || !(rating >= 1 && rating <= 5)) return bad('Bad rating.');
  await env.DB.prepare('INSERT INTO checkins (user_id, noodle_key, rating, updated) VALUES (?, ?, ?, ?) ON CONFLICT(user_id, noodle_key) DO UPDATE SET rating = excluded.rating, updated = excluded.updated')
    .bind(u.id, key, rating, Date.now()).run();
  return json({ ok: true });
};
