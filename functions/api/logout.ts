import { type Env, json, clearCookie } from './_lib';

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const m = (request.headers.get('cookie') ?? '').match(/(?:^|;\s*)nr_sid=([a-f0-9]{64})/);
  if (m) await env.DB.prepare('DELETE FROM sessions WHERE token = ?').bind(m[1]).run();
  return json({ ok: true }, 200, { 'set-cookie': clearCookie() });
};
