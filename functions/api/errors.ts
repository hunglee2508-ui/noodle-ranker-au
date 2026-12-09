import { type Env, json, body, ip, limited } from './_lib';

/** The app reports its own crashes here so they show up on the admin screen. */
export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  if (await limited(env, `err:${ip(request)}`, 20, 3600)) return json({ ok: true });
  const b = await body<{ message?: string; at?: string }>(request);
  if (!b?.message) return json({ ok: true });
  await env.DB.prepare('INSERT INTO errors (message, where_, agent, created) VALUES (?, ?, ?, ?)')
    .bind(String(b.message).slice(0, 500), String(b.at ?? '').slice(0, 300), (request.headers.get('user-agent') ?? '').slice(0, 160), Date.now()).run();
  // Keep the table small.
  await env.DB.prepare('DELETE FROM errors WHERE id < (SELECT MAX(id) - 500 FROM errors)').run();
  return json({ ok: true });
};
