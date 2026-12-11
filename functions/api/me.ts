import { type Env, json, bad, body, currentUser, clearCookie, sameOrigin } from './_lib';

/** Who am I. */
export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => json({ user: await currentUser(request, env) });

/** Delete my account and everything tied to it. */
export const onRequestDelete: PagesFunction<Env> = async ({ request, env }) => {
  if (!sameOrigin(request)) return bad('Bad origin', 403);
  const u = await currentUser(request, env);
  if (!u) return bad('Sign in first.', 401);
  await env.DB.batch([
    env.DB.prepare('DELETE FROM sessions WHERE user_id = ?').bind(u.id),
    env.DB.prepare('DELETE FROM userdata WHERE user_id = ?').bind(u.id),
    env.DB.prepare('DELETE FROM checkins WHERE user_id = ?').bind(u.id),
    env.DB.prepare('DELETE FROM lists WHERE user_id = ?').bind(u.id),
    env.DB.prepare('DELETE FROM submissions WHERE user_id = ?').bind(u.id),
    env.DB.prepare('DELETE FROM bowls WHERE user_id = ?').bind(u.id),
    env.DB.prepare('DELETE FROM seen_prices WHERE user_id = ?').bind(u.id),
    env.DB.prepare('DELETE FROM votes WHERE user_id = ?').bind(u.id),
    env.DB.prepare('DELETE FROM follows WHERE follower = ? OR followee = ?').bind(u.id, u.id),
    env.DB.prepare('DELETE FROM reports WHERE user_id = ?').bind(u.id),
    env.DB.prepare('DELETE FROM push_subs WHERE user_id = ?').bind(u.id),
    env.DB.prepare('DELETE FROM faceoff WHERE voter = ?').bind(u.id),
    env.DB.prepare('DELETE FROM reactions WHERE owner = ? OR reactor = ?').bind(u.id, u.id),
    env.DB.prepare('DELETE FROM notifs WHERE user_id = ? OR actor = ?').bind(u.id, u.id),
    env.DB.prepare('DELETE FROM users WHERE id = ?').bind(u.id),
  ]);
  return json({ ok: true }, 200, { 'set-cookie': clearCookie() });
};

/** Change display name, or hide me from top tasters and profiles. */
export const onRequestPatch: PagesFunction<Env> = async ({ request, env }) => {
  if (!sameOrigin(request)) return bad('Bad origin', 403);
  const u = await currentUser(request, env);
  if (!u) return bad('Sign in first.', 401);
  const b = await body<{ name?: string; hidePublic?: boolean }>(request);
  if (typeof b?.hidePublic === 'boolean') await env.DB.prepare('UPDATE users SET hide_public = ? WHERE id = ?').bind(b.hidePublic ? 1 : 0, u.id).run();
  if (b?.name === undefined) return json({ user: u });
  const name = (b.name ?? '').trim().slice(0, 40);
  if (!name) return bad('Enter a display name.');
  await env.DB.prepare('UPDATE users SET name = ? WHERE id = ?').bind(name, u.id).run();
  return json({ user: { ...u, name } });
};
