import type { Env } from '../_lib';

/**
 * The push timer routes (morning, nightly, run) are only for this repo's scheduled GitHub Actions.
 * Each run asks GitHub for a short-lived signed token (OIDC) and sends it as a Bearer header.
 * We check GitHub's signature and that the token is for this repo's main branch, so nobody else
 * can fire alerts at everyone. No secret has to be stored anywhere for this.
 * If CRON_SECRET is set in Cloudflare, a matching Bearer value is accepted too (manual runs).
 */
const ISSUER = 'https://token.actions.githubusercontent.com';
export const CRON_AUDIENCE = 'noodle-ranker-au';
const REPO = 'hunglee2508-ui/noodle-ranker-au';

interface GhClaims { iss: string; aud: string | string[]; repository: string; ref: string; exp: number; nbf?: number }

const b64url = (s: string) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(s.length / 4) * 4, '=')), (c) => c.charCodeAt(0));

let jwks: { at: number; keys: JsonWebKey[] } | null = null;
async function githubKeys(force = false) {
  if (force || !jwks || Date.now() - jwks.at > 3600_000) {
    const r = await fetch(`${ISSUER}/.well-known/jwks`);
    jwks = { at: Date.now(), keys: ((await r.json()) as { keys: JsonWebKey[] }).keys };
  }
  return jwks.keys;
}

async function verifyGithub(token: string): Promise<boolean> {
  const [h, p, s] = token.split('.');
  if (!h || !p || !s) return false;
  const header = JSON.parse(new TextDecoder().decode(b64url(h))) as { kid?: string; alg?: string };
  if (header.alg !== 'RS256' || !header.kid) return false;
  let jwk = (await githubKeys()).find((k) => (k as { kid?: string }).kid === header.kid);
  if (!jwk) jwk = (await githubKeys(true)).find((k) => (k as { kid?: string }).kid === header.kid);
  if (!jwk) return false;
  const key = await crypto.subtle.importKey('jwk', { ...jwk, alg: 'RS256', ext: true }, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
  if (!(await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, b64url(s), new TextEncoder().encode(`${h}.${p}`)))) return false;
  const c = JSON.parse(new TextDecoder().decode(b64url(p))) as GhClaims;
  const now = Date.now() / 1000;
  const aud = Array.isArray(c.aud) ? c.aud : [c.aud];
  return c.iss === ISSUER && aud.includes(CRON_AUDIENCE) && c.repository === REPO && c.ref === 'refs/heads/main'
    && c.exp > now && (c.nbf === undefined || c.nbf <= now + 60);
}

/** Same-length compare so the secret can't be guessed by timing. */
function sameText(a: string, b: string) {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

/** True when the request comes from this repo's scheduled job (or carries CRON_SECRET). */
export async function fromCron(request: Request, env: Env): Promise<boolean> {
  const m = (request.headers.get('authorization') ?? '').match(/^Bearer\s+(\S+)$/i);
  if (!m) return false;
  if (env.CRON_SECRET && sameText(m[1], env.CRON_SECRET)) return true;
  return verifyGithub(m[1]).catch(() => false);
}
