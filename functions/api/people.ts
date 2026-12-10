import { type Env, json, bad, body, currentUser, sameOrigin, limited, ip } from './_lib';

const HANDLE = /^[a-z0-9_]{3,20}$/;
const RESERVED = new Set(['admin', 'noodle', 'noodleranker', 'support', 'help', 'api', 'me', 'you']);

/**
 * GET                 -> { handle, suggestion } for the signed-in user
 * GET ?q=<text>       -> people matching a name or @username (public profiles only, 12 max)
 */
export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const u = await currentUser(request, env);
  const q = (new URL(request.url).searchParams.get('q') ?? '').trim().replace(/^@/, '').toLowerCase().slice(0, 40);
  if (!q) {
    if (!u) return json({ handle: null });
    const row = await env.DB.prepare('SELECT handle FROM users WHERE id = ?').bind(u.id).first<{ handle: string | null }>();
    const base = u.name.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '').slice(0, 14) || 'noodler';
    return json({ handle: row?.handle ?? null, suggestion: base.length >= 3 ? base : `${base}_noodles` });
  }
  if (q.length < 2) return json({ people: [] });
  if (await limited(env, `people:${ip(request)}`, 60, 60)) return bad('Too many searches. Try again in a minute.', 429);
  const like = q.replace(/[%_\\]/g, (c) => `\\${c}`);
  const { results } = await env.DB.prepare(
    `SELECT u.id, u.name, u.handle,
       (SELECT COUNT(*) FROM checkins c WHERE c.user_id = u.id) AS rated,
       (SELECT 1 FROM follows f WHERE f.follower = ? AND f.followee = u.id) AS following
     FROM users u
     WHERE u.hide_public = 0 AND u.id != ? AND (u.handle LIKE ? ESCAPE '\\' OR LOWER(u.name) LIKE ? ESCAPE '\\')
     ORDER BY (u.handle = ?) DESC, (u.handle LIKE ? ESCAPE '\\') DESC, rated DESC LIMIT 12`,
  ).bind(u?.id ?? '', u?.id ?? '', `${like}%`, `%${like}%`, q, `${like}%`).all();
  return json({ people: results });
};

/** Pick or change your @username: { handle }. */
export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  if (!sameOrigin(request)) return bad('Bad origin', 403);
  const u = await currentUser(request, env);
  if (!u) return bad('Sign in first.', 401);
  const b = await body<{ handle?: string }>(request);
  const h = (b?.handle ?? '').trim().replace(/^@/, '').toLowerCase();
  if (!HANDLE.test(h)) return bad('Use 3 to 20 letters, numbers or _.');
  if (RESERVED.has(h)) return bad('That username is taken.');
  const taken = await env.DB.prepare('SELECT 1 FROM users WHERE handle = ? AND id != ?').bind(h, u.id).first();
  if (taken) return bad('That username is taken.');
  await env.DB.prepare('UPDATE users SET handle = ? WHERE id = ?').bind(h, u.id).run();
  return json({ ok: true, handle: h });
};
