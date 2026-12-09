import { type Env, json, bad, body, hashPassword, same, newSession, sessionCookie, limited, ip, sameOrigin, isAdmin } from './_lib';

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  if (!sameOrigin(request)) return bad('Bad origin', 403);
  const b = await body<{ email?: string; password?: string }>(request);
  const email = (b?.email ?? '').trim().toLowerCase();
  if (await limited(env, `login:${ip(request)}:${email}`, 8, 900)) return bad('Too many tries. Wait 15 minutes and try again.', 429);
  const u = await env.DB.prepare('SELECT id, email, name, pw_hash, salt FROM users WHERE email = ?').bind(email)
    .first<{ id: string; email: string; name: string; pw_hash: string; salt: string }>();
  if (u && !u.pw_hash) return bad('This account signs in with Google. Tap Continue with Google.', 401);
  if (!u || !same(await hashPassword(b?.password ?? '', u.salt), u.pw_hash)) return bad('Email or password is wrong.', 401);
  const token = await newSession(env, u.id);
  return json({ user: { id: u.id, email: u.email, name: u.name, admin: isAdmin(env, u.email) || undefined } }, 200, { 'set-cookie': sessionCookie(token) });
};
