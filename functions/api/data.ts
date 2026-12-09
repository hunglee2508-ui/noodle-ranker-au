import { type Env, json, bad, currentUser, sameOrigin } from './_lib';

/** My saved noodles, list, check-ins etc., as one JSON blob. */
export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const u = await currentUser(request, env);
  if (!u) return bad('Sign in first.', 401);
  const row = await env.DB.prepare('SELECT data, updated FROM userdata WHERE user_id = ?').bind(u.id).first<{ data: string; updated: number }>();
  return json({ data: row ? JSON.parse(row.data) : null, updated: row?.updated ?? 0 });
};

export const onRequestPut: PagesFunction<Env> = async ({ request, env }) => {
  if (!sameOrigin(request)) return bad('Bad origin', 403);
  const u = await currentUser(request, env);
  if (!u) return bad('Sign in first.', 401);
  const text = await request.text();
  if (text.length > 2_000_000) return bad('Too big. Remove some diary photos.', 413);
  try { JSON.parse(text); } catch { return bad('Bad data.'); }
  const now = Date.now();
  await env.DB.prepare('INSERT INTO userdata (user_id, data, updated) VALUES (?, ?, ?) ON CONFLICT(user_id) DO UPDATE SET data = excluded.data, updated = excluded.updated')
    .bind(u.id, text, now).run();
  return json({ ok: true, updated: now });
};
