import type { Env } from '../_lib';
import { poke } from './_vapid';

export interface Prefs { friends: boolean; deals: boolean; rises: boolean; quiet: boolean; digest: boolean }
const DEFAULTS: Prefs = { friends: true, deals: true, rises: false, quiet: true, digest: true };
export const parsePrefs = (s: string | null | undefined): Prefs => { try { return { ...DEFAULTS, ...JSON.parse(s ?? '{}') }; } catch { return DEFAULTS; } };

/** Sydney local hour, 0-23. */
export const sydneyHour = (d = new Date()) => Number(new Intl.DateTimeFormat('en-AU', { timeZone: 'Australia/Sydney', hour: 'numeric', hourCycle: 'h23' }).format(d));
export const isQuiet = (d = new Date()) => { const h = sydneyHour(d); return h >= 22 || h < 8; };

/**
 * Store what the phone should show, then wake it. During quiet hours (if the person kept them on)
 * the message waits and the 8 am run wakes the phone instead. Returns the push status, or -1 if held.
 */
export async function deliver(env: Env, endpoint: string, prefs: Prefs, msg: Record<string, string>, pub: string, priv: string) {
  const hold = prefs.quiet && isQuiet();
  await env.DB.prepare('UPDATE push_subs SET msg = ?, pending = ? WHERE endpoint = ?').bind(JSON.stringify(msg), hold ? 1 : 0, endpoint).run();
  if (hold) return -1;
  const status = await poke(endpoint, pub, priv).catch(() => 0);
  if (status === 404 || status === 410) await env.DB.prepare('DELETE FROM push_subs WHERE endpoint = ?').bind(endpoint).run();
  return status;
}
