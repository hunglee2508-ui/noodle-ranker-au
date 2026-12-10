import { useSyncExternalStore } from 'react';

/** What the bell and phone alerts cover. Kept on the phone and sent with the push subscription. */
export interface NotifPrefs { friends: boolean; deals: boolean; rises: boolean; quiet: boolean; digest: boolean }
export const DEFAULT_PREFS: NotifPrefs = { friends: true, deals: true, rises: false, quiet: true, digest: true };

const PKEY = 'noodle-notif-prefs', TKEY = 'noodle-price-targets';
const read = <T,>(k: string, d: T): T => { try { return { ...d, ...JSON.parse(localStorage.getItem(k) ?? '{}') }; } catch { return d; } };

let prefs: NotifPrefs = read(PKEY, DEFAULT_PREFS);
/** Price targets: noodle key -> alert me at or under this per-pack price. */
let targets: Record<string, number> = read<Record<string, number>>(TKEY, {});
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());
const sub = (f: () => void) => { subs.add(f); return () => subs.delete(f); };

export const getPrefs = () => prefs;
export const getTargets = () => targets;
export function setPref<K extends keyof NotifPrefs>(k: K, v: NotifPrefs[K]) {
  prefs = { ...prefs, [k]: v };
  try { localStorage.setItem(PKEY, JSON.stringify(prefs)); } catch { /* private mode */ }
  emit(); window.dispatchEvent(new Event('noodle-push-sync'));
}
export function setTarget(k: string, max: number | null) {
  const next = { ...targets };
  if (max == null || !(max > 0)) delete next[k]; else next[k] = Math.round(max * 100) / 100;
  targets = next;
  try { localStorage.setItem(TKEY, JSON.stringify(targets)); } catch { /* private mode */ }
  emit(); window.dispatchEvent(new Event('noodle-push-sync'));
}
export const usePrefs = () => useSyncExternalStore(sub, getPrefs);
export const useTargets = () => useSyncExternalStore(sub, getTargets);
