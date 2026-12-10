import { type Env, json, bad, currentUser, sameOrigin } from './_lib';

/**
 * GET  -> { items, unread } for the bell: latest 40 things friends did to or for me.
 * POST { seen: true } -> mark them all as seen.
 */
export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const u = await currentUser(request, env);
  if (!u) return json({ items: [], unread: 0 });
  const { results } = await env.DB.prepare(`SELECT n.id, n.kind, n.actor, a.name AS actor_name, n.noodle_key AS k, n.extra, n.created, n.seen,
      EXISTS(SELECT 1 FROM follows f WHERE f.follower = ?1 AND f.followee = n.actor) AS following
    FROM notifs n JOIN users a ON a.id = n.actor WHERE n.user_id = ?1 ORDER BY n.created DESC LIMIT 40`).bind(u.id).all();
  const unread = await env.DB.prepare('SELECT COUNT(*) AS n FROM notifs WHERE user_id = ? AND seen = 0').bind(u.id).first<number>('n');
  return json({ items: results, unread: unread ?? 0 });
};

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  if (!sameOrigin(request)) return bad('Bad origin', 403);
  const u = await currentUser(request, env);
  if (!u) return bad('Sign in first.', 401);
  await env.DB.prepare('UPDATE notifs SET seen = 1 WHERE user_id = ? AND seen = 0').bind(u.id).run();
  // Keep the last 200 per person.
  await env.DB.prepare('DELETE FROM notifs WHERE user_id = ? AND id NOT IN (SELECT id FROM notifs WHERE user_id = ? ORDER BY created DESC LIMIT 200)').bind(u.id, u.id).run();
  return json({ ok: true });
};
