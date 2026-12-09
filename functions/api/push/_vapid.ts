// Web Push without a payload: we only need a signed VAPID token (ES256).
// The service worker then asks /api/push/latest what to show.
import type { Env } from '../_lib';

const b64u = (buf: ArrayBuffer | Uint8Array) => btoa(String.fromCharCode(...new Uint8Array(buf as ArrayBuffer))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const fromB64u = (s: string) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(s.length / 4) * 4, '=')), (c) => c.charCodeAt(0));

async function vapidToken(endpoint: string, pub: string, priv: string) {
  const raw = fromB64u(pub); // 0x04 | x(32) | y(32)
  const key = await crypto.subtle.importKey('jwk', { kty: 'EC', crv: 'P-256', d: priv, x: b64u(raw.slice(1, 33)), y: b64u(raw.slice(33, 65)), ext: true }, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const enc = (o: object) => b64u(new TextEncoder().encode(JSON.stringify(o)));
  const unsigned = `${enc({ typ: 'JWT', alg: 'ES256' })}.${enc({ aud: new URL(endpoint).origin, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: 'https://noodle-ranker-au.pages.dev' })}`;
  const sig = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, new TextEncoder().encode(unsigned));
  return `${unsigned}.${b64u(sig)}`;
}

/** Wake a subscription. Returns the push service's HTTP status (404/410 = gone). */
export async function poke(endpoint: string, pub: string, priv: string) {
  const r = await fetch(endpoint, {
    method: 'POST',
    headers: { TTL: '86400', Urgency: 'normal', 'Content-Length': '0', Authorization: `vapid t=${await vapidToken(endpoint, pub, priv)}, k=${pub}` },
  });
  return r.status;
}

/** The push keys: from settings if set, otherwise made once by the server and kept in the database. */
export async function pushKeys(env: Env): Promise<{ pub: string; priv: string }> {
  if (env.VAPID_PUBLIC && env.VAPID_PRIVATE) return { pub: env.VAPID_PUBLIC, priv: env.VAPID_PRIVATE };
  const row = await env.DB.prepare("SELECT v FROM settings WHERE k = 'vapid'").first<string>('v');
  if (row) return JSON.parse(row);
  const kp = (await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify'])) as CryptoKeyPair;
  const jwk = (await crypto.subtle.exportKey('jwk', kp.privateKey)) as JsonWebKey;
  const raw = new Uint8Array([4, ...fromB64u(jwk.x!), ...fromB64u(jwk.y!)]);
  const keys = { pub: b64u(raw), priv: jwk.d! };
  // INSERT OR IGNORE + re-read: if two requests race, both end up with the same stored keys.
  await env.DB.prepare("INSERT OR IGNORE INTO settings (k, v) VALUES ('vapid', ?)").bind(JSON.stringify(keys)).run();
  return JSON.parse((await env.DB.prepare("SELECT v FROM settings WHERE k = 'vapid'").first<string>('v'))!);
}
