import { GOOGLE_CLIENT_ID } from './config';
import { type Env, json, bad, body, randomId, newSession, sessionCookie, limited, ip, sameOrigin, isAdmin } from './_lib';

interface GoogleClaims { iss: string; aud: string; sub: string; email?: string; email_verified?: boolean; name?: string; exp: number }

const b64url = (s: string) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(s.length / 4) * 4, '=')), (c) => c.charCodeAt(0));

let jwks: { at: number; keys: JsonWebKey[] } | null = null;
async function googleKeys() {
  if (!jwks || Date.now() - jwks.at > 3600_000) {
    const r = await fetch('https://www.googleapis.com/oauth2/v3/certs');
    jwks = { at: Date.now(), keys: ((await r.json()) as { keys: JsonWebKey[] }).keys };
  }
  return jwks.keys;
}

/** Check a Google ID token's signature and claims. Returns the claims or null. */
async function verify(token: string, clientId: string): Promise<GoogleClaims | null> {
  const [h, p, s] = token.split('.');
  if (!h || !p || !s) return null;
  const header = JSON.parse(new TextDecoder().decode(b64url(h))) as { kid: string; alg: string };
  if (header.alg !== 'RS256') return null;
  const jwk = (await googleKeys()).find((k) => (k as { kid?: string }).kid === header.kid);
  if (!jwk) return null;
  const key = await crypto.subtle.importKey('jwk', jwk, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
  const ok = await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, b64url(s), new TextEncoder().encode(`${h}.${p}`));
  if (!ok) return null;
  const c = JSON.parse(new TextDecoder().decode(b64url(p))) as GoogleClaims;
  if (c.aud !== clientId || !['accounts.google.com', 'https://accounts.google.com'].includes(c.iss) || c.exp * 1000 < Date.now()) return null;
  return c;
}

/** Sign in (or sign up) with a Google ID token from the "Continue with Google" button. */
export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  if (!sameOrigin(request)) return bad('Bad origin', 403);
  const clientId = env.GOOGLE_CLIENT_ID || GOOGLE_CLIENT_ID;
  if (!clientId) return bad('Google sign-in is not set up yet.', 503);
  if (await limited(env, `google:${ip(request)}`, 30, 3600)) return bad('Too many tries. Wait a bit.', 429);
  const b = await body<{ credential?: string }>(request);
  const c = b?.credential ? await verify(b.credential, clientId).catch(() => null) : null;
  if (!c) return bad('Google sign-in failed. Try again.', 401);
  const email = (c.email ?? '').toLowerCase();

  let user = await env.DB.prepare('SELECT id, email, name FROM users WHERE google_sub = ?').bind(c.sub).first<{ id: string; email: string; name: string }>();
  if (!user && email && c.email_verified) {
    // Same email already signed up with a password: link Google to that account.
    user = await env.DB.prepare('SELECT id, email, name FROM users WHERE email = ?').bind(email).first();
    // Google has proved the email, but whoever set the password may not own it (signup doesn't check email).
    // So the account becomes Google-only and any sessions opened with that password are signed out.
    if (user) await env.DB.batch([
      env.DB.prepare('UPDATE users SET google_sub = ?, pw_hash = \'\', salt = \'\' WHERE id = ?').bind(c.sub, user.id),
      env.DB.prepare('DELETE FROM sessions WHERE user_id = ?').bind(user.id),
    ]);
  }
  let created = false;
  if (!user) {
    if (!email || !c.email_verified) return bad('Your Google account has no verified email.', 400);
    const id = randomId(12);
    const name = (c.name ?? email.split('@')[0]).trim().slice(0, 40);
    // No password: pw_hash stays empty, so password sign-in can never match it.
    await env.DB.prepare('INSERT INTO users (id, email, name, pw_hash, salt, created, google_sub) VALUES (?, ?, ?, \'\', \'\', ?, ?)')
      .bind(id, email, name, Date.now(), c.sub).run();
    user = { id, email, name };
    created = true;
  }
  const token = await newSession(env, user.id);
  return json({ user: { ...user, admin: isAdmin(env, user.email) || undefined } }, created ? 201 : 200, { 'set-cookie': sessionCookie(token) });
};
