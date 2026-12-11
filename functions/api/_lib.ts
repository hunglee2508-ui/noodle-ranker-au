// Shared helpers for the Pages Functions API. D1 is bound as env.DB.
export interface Env {
  DB: D1Database;
  ASSETS: Fetcher;
  ADMIN_EMAILS?: string; // comma-separated; these accounts see the moderation tools
  GOOGLE_CLIENT_ID?: string;
  VAPID_PUBLIC?: string; // base64url uncompressed P-256 public key
  VAPID_PRIVATE?: string; // base64url private scalar (d)
  CRON_SECRET?: string; // optional: lets a manual call fire the push timer routes
}

export const json = (data: unknown, status = 200, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...headers } });

export const bad = (message: string, status = 400) => json({ error: message }, status);

const enc = new TextEncoder();
const hex = (buf: ArrayBuffer) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
export const randomId = (bytes = 16) => hex(crypto.getRandomValues(new Uint8Array(bytes)).buffer);

/** PBKDF2-SHA256, 100k rounds (the Workers maximum). */
export async function hashPassword(password: string, salt: string) {
  const key = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode(salt), iterations: 100000 }, key, 256);
  return hex(bits);
}

/** Constant-time string compare. */
export function same(a: string, b: string) {
  if (a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}

const COOKIE = 'nr_sid';
const DAY = 86400;
export function sessionCookie(token: string, maxAge = 60 * DAY) {
  return `${COOKIE}=${token}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${maxAge}`;
}
export const clearCookie = () => `${COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0`;

export async function newSession(env: Env, userId: string) {
  const token = randomId(32);
  await env.DB.prepare('INSERT INTO sessions (token, user_id, expires) VALUES (?, ?, ?)').bind(token, userId, Date.now() + 60 * DAY * 1000).run();
  return token;
}

export interface User { id: string; email: string; name: string; admin?: boolean }

// The app owner. More admins can be added with the ADMIN_EMAILS setting (comma-separated).
const OWNERS = ['noodleranker2026@gmail.com'];
export const isAdmin = (env: Env, email: string) =>
  [...OWNERS, ...(env.ADMIN_EMAILS ?? '').split(',')].map((x) => x.trim().toLowerCase()).filter(Boolean).includes(email.toLowerCase());

/** The signed-in user, or null. */
export async function currentUser(request: Request, env: Env): Promise<User | null> {
  const m = (request.headers.get('cookie') ?? '').match(/(?:^|;\s*)nr_sid=([a-f0-9]{64})/);
  if (!m) return null;
  const row = await env.DB.prepare('SELECT u.id, u.email, u.name, s.expires FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token = ?')
    .bind(m[1]).first<{ id: string; email: string; name: string; expires: number }>();
  if (!row || row.expires < Date.now()) return null;
  return { id: row.id, email: row.email, name: row.name, admin: isAdmin(env, row.email) || undefined };
}

/** Simple fixed-window rate limit stored in D1. Returns true when over the limit. */
export async function limited(env: Env, key: string, max: number, windowSec: number) {
  const now = Date.now();
  const row = await env.DB.prepare('SELECT n, reset FROM attempts WHERE key = ?').bind(key).first<{ n: number; reset: number }>();
  if (!row || row.reset < now) {
    await env.DB.prepare('INSERT OR REPLACE INTO attempts (key, n, reset) VALUES (?, 1, ?)').bind(key, now + windowSec * 1000).run();
    return false;
  }
  if (row.n >= max) return true;
  await env.DB.prepare('UPDATE attempts SET n = n + 1 WHERE key = ?').bind(key).run();
  return false;
}

export const ip = (request: Request) => request.headers.get('cf-connecting-ip') ?? 'unknown';

export async function body<T>(request: Request): Promise<T | null> {
  try {
    if (Number(request.headers.get('content-length') ?? 0) > 300_000) return null;
    return (await request.json()) as T;
  } catch { return null; }
}

/** Only accept same-origin writes. */
export function sameOrigin(request: Request) {
  const o = request.headers.get('origin');
  return !o || o === new URL(request.url).origin;
}
