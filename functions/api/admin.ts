import { type Env, json, bad, body, currentUser, sameOrigin } from './_lib';

/** Moderation queue: reported or recent community items, plus recent app errors. Admins only. */
export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const u = await currentUser(request, env);
  if (!u?.admin) return bad('Admins only.', 403);
  const subs = await env.DB.prepare(`SELECT s.id, s.brand, s.name, s.store, s.photo, s.hidden, s.created, u.name AS by,
      (SELECT COUNT(*) FROM reports r WHERE r.kind = 'submission' AND r.item_id = s.id) AS reports
    FROM submissions s LEFT JOIN users u ON u.id = s.user_id ORDER BY reports DESC, s.created DESC LIMIT 40`).all();
  const bowls = await env.DB.prepare(`SELECT b.id, b.noodle_key, b.photo, b.caption, b.hidden, b.created, u.name AS by,
      (SELECT COUNT(*) FROM reports r WHERE r.kind = 'bowl' AND r.item_id = b.id) AS reports
    FROM bowls b LEFT JOIN users u ON u.id = b.user_id ORDER BY reports DESC, b.created DESC LIMIT 40`).all();
  const errors = await env.DB.prepare('SELECT message, where_ AS at, agent, created FROM errors ORDER BY id DESC LIMIT 30').all();
  const stats = await env.DB.prepare(`SELECT (SELECT COUNT(*) FROM users) AS users, (SELECT COUNT(*) FROM checkins) AS ratings,
      (SELECT COUNT(*) FROM submissions) AS added, (SELECT COUNT(*) FROM bowls) AS bowls, (SELECT COUNT(*) FROM push_subs) AS pushes`).first();
  return json({ submissions: subs.results, bowls: bowls.results, errors: errors.results, stats });
};

/** Hide or show an item. */
export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  if (!sameOrigin(request)) return bad('Bad origin', 403);
  const u = await currentUser(request, env);
  if (!u?.admin) return bad('Admins only.', 403);
  const b = await body<{ kind?: string; id?: number; hidden?: boolean }>(request);
  const table = b?.kind === 'bowl' ? 'bowls' : b?.kind === 'submission' ? 'submissions' : null;
  const id = Math.round(Number(b?.id));
  if (!table || !(id > 0)) return bad('Bad request.');
  await env.DB.prepare(`UPDATE ${table} SET hidden = ? WHERE id = ?`).bind(b?.hidden ? 1 : 0, id).run();
  if (!b?.hidden) await env.DB.prepare('DELETE FROM reports WHERE kind = ? AND item_id = ?').bind(b?.kind, id).run();
  return json({ ok: true });
};
