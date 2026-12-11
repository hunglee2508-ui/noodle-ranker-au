import { type Env, json, body, clearCookie } from './_lib';

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const m = (request.headers.get('cookie') ?? '').match(/(?:^|;\s*)nr_sid=([a-f0-9]{64})/);
  if (m) {
    const b = await body<{ endpoint?: string | null }>(request);
    const s = await env.DB.prepare('SELECT user_id FROM sessions WHERE token = ?').bind(m[1]).first<{ user_id: string }>();
    // This phone's alerts stop belonging to the account that signed out.
    if (s && typeof b?.endpoint === 'string' && b.endpoint) {
      await env.DB.prepare('UPDATE push_subs SET user_id = NULL WHERE endpoint = ? AND user_id = ?').bind(b.endpoint, s.user_id).run();
    }
    await env.DB.prepare('DELETE FROM sessions WHERE token = ?').bind(m[1]).run();
  }
  return json({ ok: true }, 200, { 'set-cookie': clearCookie() });
};
