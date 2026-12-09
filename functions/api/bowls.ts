import { type Env, json, bad, body, currentUser, limited, sameOrigin } from './_lib';

/** Bowl photos people shared for a noodle (?key=r-shin-ramyun), or the latest across all. */
export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const key = new URL(request.url).searchParams.get('key');
  const q = key
    ? env.DB.prepare('SELECT b.id, b.noodle_key AS k, b.photo, b.caption, b.created, u.name AS by FROM bowls b LEFT JOIN users u ON u.id = b.user_id WHERE b.noodle_key = ? AND b.hidden = 0 ORDER BY b.created DESC LIMIT 12').bind(key.slice(0, 120))
    : env.DB.prepare('SELECT b.id, b.noodle_key AS k, b.photo, b.caption, b.created, u.name AS by FROM bowls b LEFT JOIN users u ON u.id = b.user_id WHERE b.hidden = 0 ORDER BY b.created DESC LIMIT 24');
  const { results } = await q.all();
  return json(results, 200, { 'cache-control': 'public, max-age=60' });
};

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  if (!sameOrigin(request)) return bad('Bad origin', 403);
  const u = await currentUser(request, env);
  if (!u) return bad('Sign in to share a photo.', 401);
  if (await limited(env, `bowl:${u.id}`, 15, 86400)) return bad('That is a lot of bowls for one day. Try tomorrow.', 429);
  const b = await body<{ key?: string; photo?: string; caption?: string }>(request);
  const key = (b?.key ?? '').slice(0, 120);
  if (!/^[rp]-[\w-]+$/.test(key)) return bad('Bad noodle.');
  const photo = typeof b?.photo === 'string' && b.photo.startsWith('data:image/jpeg;base64,') && b.photo.length < 160_000 ? b.photo : null;
  if (!photo) return bad('Photo is missing or too big.');
  const r = await env.DB.prepare('INSERT INTO bowls (user_id, noodle_key, photo, caption, created) VALUES (?, ?, ?, ?, ?)')
    .bind(u.id, key, photo, (b?.caption ?? '').trim().slice(0, 140) || null, Date.now()).run();
  return json({ ok: true, id: r.meta.last_row_id }, 201);
};

/** Remove my own photo. */
export const onRequestDelete: PagesFunction<Env> = async ({ request, env }) => {
  if (!sameOrigin(request)) return bad('Bad origin', 403);
  const u = await currentUser(request, env);
  if (!u) return bad('Sign in first.', 401);
  const id = Math.round(Number(new URL(request.url).searchParams.get('id')));
  await env.DB.prepare('DELETE FROM bowls WHERE id = ? AND user_id = ?').bind(id, u.id).run();
  return json({ ok: true });
};
