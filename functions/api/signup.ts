import { type Env, json, bad, body, hashPassword, randomId, newSession, sessionCookie, limited, ip, sameOrigin, isAdmin } from './_lib';

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  if (!sameOrigin(request)) return bad('Bad origin', 403);
  if (await limited(env, `signup:${ip(request)}`, 10, 3600)) return bad('Too many sign-ups from here. Try again in an hour.', 429);
  const b = await body<{ email?: string; password?: string; name?: string }>(request);
  const email = (b?.email ?? '').trim().toLowerCase();
  const name = (b?.name ?? '').trim().slice(0, 40);
  const password = b?.password ?? '';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 120) return bad('Enter a valid email.');
  if (password.length < 8) return bad('Password needs at least 8 characters.');
  if (!name) return bad('Enter a display name.');
  const exists = await env.DB.prepare('SELECT 1 FROM users WHERE email = ?').bind(email).first();
  if (exists) return bad('That email already has an account. Sign in instead.', 409);
  const id = randomId(12), salt = randomId(16);
  await env.DB.prepare('INSERT INTO users (id, email, name, pw_hash, salt, created) VALUES (?, ?, ?, ?, ?, ?)')
    .bind(id, email, name, await hashPassword(password, salt), salt, Date.now()).run();
  const token = await newSession(env, id);
  return json({ user: { id, email, name, admin: isAdmin(env, email) || undefined } }, 201, { 'set-cookie': sessionCookie(token) });
};
