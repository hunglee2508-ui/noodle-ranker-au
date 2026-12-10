// Deal alerts that arrive even when the app is closed (Web Push).
// The server only wakes the phone; the service worker then asks what to show.
import { labelFor } from './me';
import { getPrefs, getTargets } from './notifPrefs';

const fromB64u = (s: string) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(s.length / 4) * 4, '=')), (c) => c.charCodeAt(0));

let cfg: Promise<{ vapidPublic: string | null }> | null = null;
const config = () => (cfg ??= fetch('/api/config').then((r) => r.json()).catch(() => ({ vapidPublic: null })));

export const pushSupported = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

const watchList = (keys: string[]) => [...new Set(keys)].map((k) => { const l = labelFor(k); return { k, t: `${l.brand} ${l.name}`.trim() }; });

/** Ask permission, subscribe, and tell the server which noodles to watch. Returns an error message or null. */
export async function enablePush(keys: string[], nightly = false): Promise<string | null> {
  if (!pushSupported()) return 'This browser can\'t get notifications. On iPhone, add the app to your Home Screen first, then open it from there.';
  const perm = Notification.permission === 'granted' ? 'granted' : await Notification.requestPermission();
  if (perm !== 'granted') return 'Notifications are blocked. Allow them in your phone settings for this app.';
  const { vapidPublic } = await config();
  if (!vapidPublic) return null; // server push not set up: in-app alerts still work
  const reg = await navigator.serviceWorker.ready;
  const sub = (await reg.pushManager.getSubscription()) ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: fromB64u(vapidPublic) }));
  await saveWatch(sub, keys, nightly);
  return null;
}

async function saveWatch(sub: PushSubscription, keys: string[], nightly: boolean) {
  const j = sub.toJSON();
  await fetch('/api/push/subscribe', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({
    endpoint: j.endpoint, keys: j.keys, watch: watchList(keys), nightly, prefs: getPrefs(),
    targets: Object.entries(getTargets()).map(([k, max]) => ({ k, t: watchList([k])[0].t, max })),
  }) }).catch(() => {});
}

/** Keep the server's watch list in step with saved noodles. */
export async function syncWatch(keys: string[], nightly = false) {
  if (!pushSupported() || Notification.permission !== 'granted') return;
  const reg = await navigator.serviceWorker.getRegistration();
  const sub = await reg?.pushManager.getSubscription();
  if (sub) await saveWatch(sub, keys, nightly);
}

export async function disablePush() {
  const reg = await navigator.serviceWorker?.getRegistration();
  const sub = await reg?.pushManager.getSubscription();
  if (!sub) return;
  await fetch('/api/push/subscribe', { method: 'DELETE', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ endpoint: sub.endpoint }) }).catch(() => {});
  await sub.unsubscribe().catch(() => {});
}
