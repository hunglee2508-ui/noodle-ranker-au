import { type Env, json, bad, body, currentUser, limited, sameOrigin } from './_lib';

const STORES = new Set(['Thai Kee', 'Gong Grocer', 'Tong Li', 'KMall09', 'Umall', 'Woolworths', 'Coles', 'Aldi', 'IGA', 'Asian Pantry', 'Other']);
const RECENT = 60 * 86400_000;

/**
 * Shelf prices people saw in shops, shared with everyone.
 * GET  -> latest price per noodle and shop from the last 60 days: [{ k, store, per, at, n }]
 *         (n = how many people logged it; per = the latest one's price per pack)
 * POST -> { key, store, price, count } from a signed-in person.
 */
export const onRequestGet: PagesFunction<Env> = async ({ env }) => {
  const { results } = await env.DB.prepare(`SELECT noodle_key AS k, store, price / count AS per, created AS at,
      (SELECT COUNT(*) FROM seen_prices s2 WHERE s2.noodle_key = s.noodle_key AND s2.store = s.store AND s2.created > ?) AS n
    FROM seen_prices s WHERE created > ? AND created = (SELECT MAX(created) FROM seen_prices s3 WHERE s3.noodle_key = s.noodle_key AND s3.store = s.store)
    LIMIT 2000`).bind(Date.now() - RECENT, Date.now() - RECENT).all();
  return json(results, 200, { 'cache-control': 'public, max-age=120' });
};

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  if (!sameOrigin(request)) return bad('Bad origin', 403);
  const u = await currentUser(request, env);
  if (!u) return bad('Sign in to share prices.', 401);
  if (await limited(env, `seen:${u.id}`, 60, 86400)) return bad('That is a lot of prices for one day.', 429);
  const b = await body<{ key?: string; store?: string; price?: number; count?: number }>(request);
  const key = (b?.key ?? '').slice(0, 120), store = b?.store ?? '';
  const price = Number(b?.price), count = Math.round(Number(b?.count ?? 1));
  if (!/^r-[\w-]+$/.test(key) || !STORES.has(store) || !(price > 0 && price < 200) || !(count >= 1 && count <= 40)) return bad('Check the price.');
  await env.DB.prepare(`INSERT INTO seen_prices (noodle_key, store, user_id, price, count, created) VALUES (?, ?, ?, ?, ?, ?)
    ON CONFLICT(noodle_key, store, user_id) DO UPDATE SET price = excluded.price, count = excluded.count, created = excluded.created`)
    .bind(key, store, u.id, price, count, Date.now()).run();
  return json({ ok: true });
};
