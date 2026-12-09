import { type Env, json, bad, body, currentUser, limited, sameOrigin } from './_lib';

const HIDE_AT = 3; // reports from different people before an item hides itself

/** Report a community noodle or bowl photo. Three reports hide it until an admin looks. */
export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  if (!sameOrigin(request)) return bad('Bad origin', 403);
  const u = await currentUser(request, env);
  if (!u) return bad('Sign in to report.', 401);
  if (await limited(env, `report:${u.id}`, 30, 86400)) return bad('Too many reports today.', 429);
  const b = await body<{ kind?: string; id?: number; reason?: string }>(request);
  const kind = b?.kind === 'bowl' ? 'bowl' : b?.kind === 'submission' ? 'submission' : null;
  const id = Math.round(Number(b?.id));
  if (!kind || !(id > 0)) return bad('Bad report.');
  const table = kind === 'bowl' ? 'bowls' : 'submissions';
  await env.DB.prepare('INSERT OR IGNORE INTO reports (kind, item_id, user_id, reason, created) VALUES (?, ?, ?, ?, ?)')
    .bind(kind, id, u.id, (b?.reason ?? '').slice(0, 80) || null, Date.now()).run();
  const n = await env.DB.prepare('SELECT COUNT(*) AS n FROM reports WHERE kind = ? AND item_id = ?').bind(kind, id).first<number>('n');
  if ((n ?? 0) >= HIDE_AT || u.admin) await env.DB.prepare(`UPDATE ${table} SET hidden = 1 WHERE id = ?`).bind(id).run();
  return json({ ok: true });
};
