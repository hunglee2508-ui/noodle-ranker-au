import { type Env, json, bad, body, currentUser, randomId, limited, ip, sameOrigin } from './_lib';

/** Share a shopping list: returns an id for a link anyone can open. */
export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  if (!sameOrigin(request)) return bad('Bad origin', 403);
  if (await limited(env, `list:${ip(request)}`, 30, 3600)) return bad('Too many shared lists. Try later.', 429);
  const u = await currentUser(request, env);
  const b = await body<{ keys?: string[]; name?: string }>(request);
  const keys = (b?.keys ?? []).filter((k) => typeof k === 'string' && /^[rp]-[\w-]+$/.test(k)).slice(0, 100);
  if (!keys.length) return bad('The list is empty.');
  const id = randomId(6);
  await env.DB.prepare('INSERT INTO lists (id, user_id, name, data, created) VALUES (?, ?, ?, ?, ?)')
    .bind(id, u?.id ?? null, (b?.name ?? u?.name ?? '').slice(0, 40), JSON.stringify(keys), Date.now()).run();
  return json({ id });
};

/** Open a shared list: /api/lists?id=abc */
export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const id = new URL(request.url).searchParams.get('id') ?? '';
  if (!/^[a-f0-9]{12}$/.test(id)) return bad('No such list.', 404);
  const row = await env.DB.prepare('SELECT name, data, created FROM lists WHERE id = ?').bind(id).first<{ name: string; data: string; created: number }>();
  if (!row) return bad('No such list.', 404);
  return json({ name: row.name, keys: JSON.parse(row.data), created: row.created });
};
