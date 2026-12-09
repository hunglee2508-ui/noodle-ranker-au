import { type Env, json, bad, body, currentUser, limited, sameOrigin } from './_lib';

const EMOJI = new Set(['🔥', '😋', '🤤', '🌶️', '🤢']);

/** React to a friend's rating: { owner, key, emoji } (emoji null removes my reaction). */
export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  if (!sameOrigin(request)) return bad('Bad origin', 403);
  const u = await currentUser(request, env);
  if (!u) return bad('Sign in to react.', 401);
  if (await limited(env, `react:${u.id}`, 200, 86400)) return bad('Slow down.', 429);
  const b = await body<{ owner?: string; key?: string; emoji?: string | null }>(request);
  const owner = (b?.owner ?? '').slice(0, 40), key = (b?.key ?? '').slice(0, 120);
  if (!owner || !/^[rp]-[\w-]+$/.test(key)) return bad('Bad request.');
  if (!b?.emoji) await env.DB.prepare('DELETE FROM reactions WHERE owner = ? AND noodle_key = ? AND reactor = ?').bind(owner, key, u.id).run();
  else if (EMOJI.has(b.emoji)) await env.DB.prepare('INSERT INTO reactions (owner, noodle_key, reactor, emoji, created) VALUES (?, ?, ?, ?, ?) ON CONFLICT(owner, noodle_key, reactor) DO UPDATE SET emoji = excluded.emoji, created = excluded.created')
    .bind(owner, key, u.id, b.emoji, Date.now()).run();
  else return bad('Bad emoji.');
  return json({ ok: true });
};
