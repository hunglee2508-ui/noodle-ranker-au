import { useEffect, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { haptic } from '../haptics';
import { play } from '../sound';
import { t } from '../i18n';
import { useMe, labelFor } from '../me';
import { enablePush, pushSupported } from '../push';
import { ProfileSheet } from './Social';
import { FindFriends } from './FindFriends';
import { AccountForm } from './Account';
import type { PriceAlert } from '../priceAlerts';
import { usePrefs, setPref, getPrefs as getPrefsSafe, type NotifPrefs } from '../notifPrefs';
import { claimPop } from '../popslot';

export interface Notif { id: number; kind: 'follow' | 'react' | 'rec'; actor: string; actor_name: string; k: string | null; extra: string | null; created: number; seen: number; following: number }
export interface Person { id: string; name: string; handle: string | null; following: number; follows_me: number; active: number | null }

async function call<T>(path: string, init?: RequestInit): Promise<{ ok: boolean; data: T & { error?: string } }> {
  try {
    const r = await fetch(path, { credentials: 'same-origin', headers: { 'content-type': 'application/json' }, ...init });
    return { ok: r.ok, data: await r.json() };
  } catch { return { ok: false, data: { error: t('No connection. Try again.') } as T & { error?: string } }; }
}

/* ---------- One shared store: the bell, the toast and the sheet all read it ---------- */
type Toast = { icon: string; text: string };
type State = { items: Notif[]; unread: number; open: boolean; toast: Toast | null; loaded: boolean; alerts: PriceAlert[]; alertSeen: string[] };
const SEEN_KEY = 'noodle-alerts-seen', TOASTED_KEY = 'noodle-alerts-toasted';
const readList = (k: string): string[] => { try { return JSON.parse(localStorage.getItem(k) ?? '[]'); } catch { return []; } };
const writeList = (k: string, v: string[]) => { try { localStorage.setItem(k, JSON.stringify(v.slice(-200))); } catch { /* private mode */ } };
let state: State = { items: [], unread: 0, open: false, toast: null, loaded: false, alerts: [], alertSeen: readList(SEEN_KEY) };
const subs = new Set<() => void>();
const set = (p: Partial<State>) => { state = { ...state, ...p }; subs.forEach((f) => f()); };
const useStore = () => useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => state);
const alertUnread = (st: State) => st.alerts.filter((a) => !st.alertSeen.includes(a.id)).length;
const showToast = (tst: Toast) => {
  haptic([12, 60, 12]); play('ding');
  set({ toast: tst });
  window.setTimeout(() => { if (state.toast === tst) set({ toast: null }); }, 5000);
};

/** Price news for saved noodles: App recomputes it when specials or saved noodles change. */
export function setPriceAlerts(alerts: PriceAlert[]) {
  const prevIds = new Set(state.alerts.map((a) => a.id));
  set({ alerts });
  const toasted = readList(TOASTED_KEY);
  const fresh = alerts.filter((a) => !state.alertSeen.includes(a.id) && !toasted.includes(a.id) && !prevIds.has(a.id));
  if (!fresh.length) return;
  writeList(TOASTED_KEY, [...toasted, ...fresh.map((a) => a.id)]);
  // Give the app a moment to settle before the banner drops in.
  // One pop-up per open: if something else already took the slot, the bell count is enough.
  window.setTimeout(() => { if (!state.open && claimPop('alerts')) showToast(alertLine(fresh[0], fresh.length)); }, 1800);
}

function alertLine(a: PriceAlert, more = 1): Toast {
  const l = labelFor(a.k);
  const name = `${l.brand} ${l.name}`.trim();
  const price = `$${a.now.toFixed(2)}`, was = a.was ? `$${a.was.toFixed(2)}` : '';
  const extra = more > 1 ? ` ${t('(+{n} more)', { n: more - 1 })}` : '';
  if (a.kind === 'deal') return { icon: '🏷️', text: (was ? t('{n} is on special at {s}: {p} a pack, was {w}.', { n: name, s: a.store, p: price, w: was }) : t('{n} is on special at {s}: {p} a pack.', { n: name, s: a.store, p: price })) + extra };
  if (a.kind === 'target') return { icon: '🎯', text: t('{n} hit your price: {p} at {s} (you wanted {w} or less).', { n: name, p: price, s: a.store, w: was }) + extra };
  if (a.kind === 'drop') return { icon: '📉', text: t('{n} dropped to {p} at {s} (was {w}).', { n: name, p: price, s: a.store, w: was }) + extra };
  return { icon: '📈', text: t('{n} went up to {p} at {s} (was {w}).', { n: name, p: price, s: a.store, w: was }) + extra };
}

export async function refreshNotifs() {
  const r = await call<{ items: Notif[]; unread: number }>('/api/notifs');
  if (!r.ok) return;
  const before = new Set(state.items.map((n) => n.id));
  const fresh = r.data.items.filter((n) => !n.seen && !before.has(n.id));
  // Something new arrived while the app is open: buzz, ding and show a banner.
  if (state.loaded && fresh.length && !state.open && getPrefsSafe().friends) { const l = line(fresh[0]); showToast({ icon: l.icon, text: l.text }); }
  set({ items: r.data.items, unread: r.data.unread, loaded: true });
}
export const openNotifs = () => { set({ open: true, toast: null }); haptic(8); };

function line(n: Notif) {
  const who = n.actor_name;
  const l = n.k ? labelFor(n.k) : null;
  const title = l ? `${l.brand} ${l.name}`.trim() : '';
  if (n.kind === 'follow') return n.extra === 'back' ? { icon: '🤝', text: t('{x} followed you back. You are noodle mates now.', { x: who }) } : { icon: '👋', text: t('{x} started following you.', { x: who }) };
  if (n.kind === 'react') return { icon: n.extra ?? '🔥', text: t('{x} reacted {e} to your {n} rating.', { x: who, e: n.extra ?? '', n: title }) };
  let note = '';
  try { note = (JSON.parse(n.extra ?? '{}') as { note?: string }).note ?? ''; } catch { /* old row */ }
  return { icon: '🍜', text: t('{x} sent you {n}.', { x: who, n: title }), note };
}

const ago = (ms: number) => {
  const m = Math.round((Date.now() - ms) / 60000);
  if (m < 1) return t('just now');
  if (m < 60) return t('{n} min ago', { n: m });
  const h = Math.round(m / 60);
  return h < 24 ? t('{n} h ago', { n: h }) : Math.round(h / 24) === 1 ? t('yesterday') : t('{n} days ago', { n: Math.round(h / 24) });
};

/* ---------- Bell with a red count, for the header ---------- */
export function Bell({ className = '' }: { className?: string }) {
  const me = useMe();
  const s = useStore();
  useEffect(() => {
    if (!me.user) { set({ items: [], unread: 0, loaded: false }); return; }
    refreshNotifs();
    const tick = () => document.visibilityState === 'visible' && refreshNotifs();
    const id = window.setInterval(tick, 45_000);
    document.addEventListener('visibilitychange', tick);
    return () => { window.clearInterval(id); document.removeEventListener('visibilitychange', tick); };
  }, [me.user?.id]);
  const n = s.unread + alertUnread(s);
  return (
    <button className={`bell ${n ? 'has' : ''} ${className}`} onClick={openNotifs} aria-label={n ? t('{n} new', { n }) : t('Notifications')}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z" /><path d="M10 20a2 2 0 0 0 4 0" /></svg>
      {n > 0 && <b>{n > 9 ? '9+' : n}</b>}
    </button>
  );
}

/* ---------- The sheet and the pop-in banner; mounted once in App ---------- */
export function NotifCenter({ onOpenRanked }: { onOpenRanked: (id: string) => void }) {
  const s = useStore();
  const me = useMe();
  const [profile, setProfile] = useState<string | null>(null);
  const [pushMsg, setPushMsg] = useState<string | null>(null);
  const [pushOn, setPushOn] = useState(() => pushSupported() && Notification.permission === 'granted');
  useEffect(() => {
    if (new URLSearchParams(location.search).get('notifs') === '1') { openNotifs(); history.replaceState(null, '', '/'); }
  }, []);
  useEffect(() => {
    if (!s.open || !s.unread) return;
    call('/api/notifs', { method: 'POST', body: '{}' }).then(() => set({ unread: 0 }));
  }, [s.open]);
  useEffect(() => {
    if (!s.open) return;
    const ids = [...new Set([...state.alertSeen, ...state.alerts.map((a) => a.id)])];
    writeList(SEEN_KEY, ids);
  }, [s.open]);
  const close = () => { set({ open: false, items: state.items.map((n) => ({ ...n, seen: 1 })), alertSeen: [...new Set([...state.alertSeen, ...state.alerts.map((a) => a.id)])] }); };
  const followBack = async (n: Notif) => {
    haptic([10, 30, 10]); play('pop');
    set({ items: state.items.map((x) => (x.actor === n.actor ? { ...x, following: 1 } : x)) });
    await call('/api/social', { method: 'POST', body: JSON.stringify({ id: n.actor, follow: true }) });
  };
  const open = (n: Notif) => {
    if (n.kind !== 'follow' && n.k?.startsWith('r-')) { close(); onOpenRanked(n.k.slice(2)); }
    else setProfile(n.actor);
  };
  const turnOnPush = async () => {
    // Phone alerts cover friends and deals on saved noodles.
    const err = await enablePush([...(me.favs ?? []), ...(me.list ?? [])], me.nightly);
    if (err && /iPhone|iPad|iPod/.test(navigator.userAgent) && !(window as unknown as { PushManager?: unknown }).PushManager) { window.dispatchEvent(new Event('noodle-install-help')); return; }
    if (err) setPushMsg(t(err)); else { me.setAlerts(true); setPushOn(true); setPushMsg(t('Done. Your phone will buzz for deals on your saved noodles and when friends do something.')); }
  };
  return createPortal(
    <>
      {s.toast && !s.open && (() => {
        const l = s.toast;
        return (
          <button className="notif-toast" onClick={openNotifs}>
            <span className="notif-ico" aria-hidden="true">{l.icon}</span>
            <span>{l.text}</span>
          </button>
        );
      })()}
      {s.open && (
        <div className="sheet-backdrop" onClick={close}>
          <div className="sheet notif-sheet" role="dialog" aria-label={t('Notifications')} onClick={(e) => e.stopPropagation()}>
            <button className="close" onClick={close} aria-label={t('Close')}>×</button>
            <h2>🔔 {t('Notifications')}</h2>
            {!pushOn && pushSupported() && (
              <button className="notif-push" onClick={turnOnPush}>📲 {t('Get these on your phone too')}</button>
            )}
            {pushMsg && <p className="small">{pushMsg}</p>}
            {s.alerts.length > 0 && (
              <>
                <h4 className="notif-sec">🏷️ {t('Prices on your saved noodles')}</h4>
                <ul className="notif-list">
                  {s.alerts.map((a) => {
                    const l = alertLine(a);
                    return (
                      <li key={a.id} className={s.alertSeen.includes(a.id) ? '' : 'new'}>
                        <button className="notif-main" onClick={() => { close(); onOpenRanked(a.k.slice(2)); }}>
                          <span className={`alert-ico ${a.kind}`} aria-hidden="true">{l.icon}</span>
                          <span><span>{l.text}</span><small>{ago(a.created)}</small></span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </>
            )}
            {s.alerts.length === 0 && <p className="small">💡 {t('Save noodles with ♡ or add them to your list, and you will hear here when they go on special or change price.')}</p>}
            {(s.items.length > 0 || me.user) && <h4 className="notif-sec">👋 {t('From your noodle mates')}</h4>}
            {me.user && s.items.length === 0 && <p className="small">{t('Nothing yet. When someone follows you, reacts to a rating or sends you a noodle, it shows up here.')}</p>}
            <ul className="notif-list">
              {s.items.map((n) => {
                const l = line(n);
                return (
                  <li key={n.id} className={n.seen ? '' : 'new'}>
                    <button className="notif-main" onClick={() => open(n)}>
                      <span className="acct-avatar sm" aria-hidden="true">{n.actor_name.slice(0, 1).toUpperCase()}<i>{l.icon}</i></span>
                      <span><span>{l.text}</span>{l.note && <q>{l.note}</q>}<small>{ago(n.created)}</small></span>
                    </button>
                    {n.kind === 'follow' && !n.following && <button className="chip sm on" onClick={() => followBack(n)}>{t('Follow back')}</button>}
                    {n.kind === 'follow' && !!n.following && <span className="mate-tag">✓ {t('Mates')}</span>}
                  </li>
                );
              })}
            </ul>
            <details className="notif-settings-wrap">
              <summary>⚙️ {t('Notification settings')}</summary>
              <NotifSettings />
            </details>
          </div>
        </div>
      )}
      {profile && <ProfileSheet id={profile} onClose={() => setProfile(null)} onOpenRanked={(id) => { setProfile(null); close(); onOpenRanked(id); }} />}
    </>,
    document.body,
  );
}

/* ---------- Home: your noodle mates, front and centre ---------- */
export function FriendsStrip({ onOpenRanked }: { onOpenRanked: (id: string) => void }) {
  const me = useMe();
  const s = useStore();
  const [people, setPeople] = useState<Person[] | null>(null);
  const [profile, setProfile] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  useEffect(() => {
    if (!me.user) { setPeople(null); return; }
    call<{ people?: Person[] }>('/api/social').then((r) => r.ok && setPeople(r.data.people ?? []));
  }, [me.user?.id, s.unread]);
  const mates = (people ?? []).filter((p) => p.following && p.follows_me).length;
  const waiting = (people ?? []).filter((p) => p.follows_me && !p.following).length;
  return (
    <section className="mates">
      <div className="sec-head">
        <h2 className="home-title">{t('Noodle mates')}</h2>
        {me.user && <span className="sec-count">{mates}</span>}
        {me.user && s.unread > 0 && <button className="mates-new" onClick={openNotifs}>🔔 {t('{n} new', { n: s.unread })}</button>}
      </div>
      {!me.user ? (
        <button className="mates-empty" onClick={() => setAdding(true)}>
          <span className="mates-faces" aria-hidden="true">🧑‍🍳🍜👩‍🍳</span>
          <span><b>{t('Rate noodles with your mates')}</b><small>{t('See what they rate, send them noodles to try, and get pinged when they follow you.')}</small></span>
          <span className="go" aria-hidden="true">›</span>
        </button>
      ) : (
        <div className="mates-row">
          <button className="mate add" onClick={() => setAdding(true)}>
            <span className="mate-face">+</span><small>{t('Add')}</small>
          </button>
          {(people ?? []).map((p) => (
            <button key={p.id} className={`mate ${p.following && p.follows_me ? 'both' : ''}`} onClick={() => setProfile(p.id)}>
              <span className="mate-face">{p.name.slice(0, 1).toUpperCase()}{p.following && p.follows_me ? <i>✓</i> : !p.following ? <i className="wait">!</i> : null}</span>
              <small>{p.name.split(' ')[0]}</small>
            </button>
          ))}
          {people && people.length === 0 && <p className="mates-hint">{t('No mates yet. Tap + to find them by name, @username or QR.')}</p>}
        </div>
      )}
      {waiting > 0 && <p className="mates-hint">{waiting === 1 ? t('Someone follows you. Tap the face with ! to follow back.') : t('{n} people follow you. Tap a face with ! to follow back.', { n: waiting })}</p>}
      {adding && (
        <div className="sheet-backdrop" onClick={() => setAdding(false)}>
          <div className="sheet" onClick={(e) => e.stopPropagation()}>
            <button className="close" onClick={() => setAdding(false)} aria-label={t('Close')}>×</button>
            <h2>👋 {t('Find your noodle mates')}</h2>
            {me.user ? <FindFriends onOpen={(id) => { setAdding(false); setProfile(id); }} /> : <AccountForm reason={t('Sign in so your mates can find you.')} />}
          </div>
        </div>
      )}
      {profile && <ProfileSheet id={profile} onClose={() => { setProfile(null); call<{ people?: Person[] }>('/api/social').then((r) => r.ok && setPeople(r.data.people ?? [])); }} onOpenRanked={(id) => { setProfile(null); onOpenRanked(id); }} />}
    </section>
  );
}

/* ---------- Detail sheet: send this noodle to friends ---------- */
export function SendToFriend({ k, title, onClose }: { k: string; title: string; onClose: () => void }) {
  const me = useMe();
  const [people, setPeople] = useState<Person[] | null>(null);
  const [pick, setPick] = useState<string[]>([]);
  const [note, setNote] = useState('');
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (me.user) call<{ people?: Person[] }>('/api/social').then((r) => setPeople(r.ok ? r.data.people ?? [] : [])); }, [me.user?.id]);
  const send = async () => {
    setBusy(true);
    const r = await call<{ sent: number }>('/api/recommend', { method: 'POST', body: JSON.stringify({ to: pick, key: k, title, note }) });
    setBusy(false);
    if (r.ok) { haptic([10, 40, 10]); play('win'); setMsg(t('Sent to {n}!', { n: r.data.sent })); window.setTimeout(onClose, 1200); }
    else setMsg(r.data.error ? t(r.data.error) : t('Could not send. Try again.'));
  };
  return createPortal(
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet send-sheet" role="dialog" aria-label={t('Send to a mate')} onClick={(e) => e.stopPropagation()}>
        <button className="close" onClick={onClose} aria-label={t('Close')}>×</button>
        <h2>📨 {t('Send to a mate')}</h2>
        <p className="small">{title}</p>
        {!me.user && <AccountForm reason={t('Sign in to send noodles to your mates.')} />}
        {me.user && people === null && <p className="small">…</p>}
        {me.user && people && people.length === 0 && <p className="small">{t('Follow some mates first, then you can send them noodles. Find them on Home › Noodle mates.')}</p>}
        {me.user && people && people.length > 0 && (
          <>
            <div className="send-people">
              {people.map((p) => {
                const on = pick.includes(p.id);
                return (
                  <button key={p.id} className={`mate ${on ? 'picked' : ''}`} aria-pressed={on} onClick={() => { haptic(6); setPick((x) => (on ? x.filter((y) => y !== p.id) : [...x, p.id])); }}>
                    <span className="mate-face">{p.name.slice(0, 1).toUpperCase()}{on && <i>✓</i>}</span>
                    <small>{p.name.split(' ')[0]}</small>
                  </button>
                );
              })}
            </div>
            <label className="send-note">{t('Add a note (optional)')}
              <input value={note} maxLength={140} onChange={(e) => setNote(e.target.value)} placeholder={t('You have to try this one')} />
            </label>
            <button className="fc-btn wide" disabled={!pick.length || busy} onClick={send}>
              {busy ? '…' : pick.length ? t('Send to {n}', { n: pick.length }) : t('Pick a mate')}
            </button>
          </>
        )}
        {msg && <p className="small send-msg">{msg}</p>}
      </div>
    </div>,
    document.body,
  );
}

/* ---------- Settings: what pings you, and when ---------- */
const ROWS: { k: keyof NotifPrefs; icon: string; label: string; hint: string }[] = [
  { k: 'friends', icon: '👋', label: 'Friends', hint: 'Follows, reactions and noodles mates send you' },
  { k: 'deals', icon: '🏷️', label: 'Deals and price drops', hint: 'Saved and listed noodles going on special or getting cheaper' },
  { k: 'rises', icon: '📈', label: 'Price rises', hint: 'When a saved noodle gets dearer at a shop' },
  { k: 'digest', icon: '🗞️', label: 'Sunday roundup', hint: 'One alert on Sunday morning with your deals for the week' },
  { k: 'quiet', icon: '🌙', label: 'Quiet hours', hint: 'No phone alerts 10 pm to 8 am; they wait for the morning' },
];

export function NotifSettings() {
  const p = usePrefs();
  return (
    <ul className="notif-settings">
      {ROWS.map((r) => (
        <li key={r.k}>
          <label>
            <span className="ns-ico" aria-hidden="true">{r.icon}</span>
            <span className="ns-text"><b>{t(r.label)}</b><small>{t(r.hint)}</small></span>
            <input type="checkbox" role="switch" className="ns-switch" checked={p[r.k]} onChange={(e) => { haptic(8); setPref(r.k, e.target.checked); }} />
          </label>
        </li>
      ))}
    </ul>
  );
}

/** Unread count for badges outside the header (the Me tab). */
export function useUnread() { const s = useStore(); return s.unread + alertUnread(s); }
