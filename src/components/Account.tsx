import { useEffect, useRef, useState } from 'react';
import { useMe } from '../me';
import { t } from '../i18n';
import { shareProfile } from './Social';

/** Sign up / sign in form. Used in the Me tab and wherever an action needs an account. */
export function AccountForm({ reason, onDone, initialMode = 'signup' }: { reason?: string; onDone?: () => void; initialMode?: 'signup' | 'signin' }) {
  const me = useMe();
  const [mode, setMode] = useState<'signup' | 'signin'>(initialMode);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setErr(null);
    const problem = mode === 'signup' ? await me.signUp(email, password, name) : await me.signIn(email, password);
    setBusy(false);
    if (problem) setErr(problem); else onDone?.();
  };

  return (
    <form className="acct-form" onSubmit={submit}>
      {reason && <p className="small">{reason}</p>}
      <GoogleButton onDone={onDone} />
      <div className="acct-tabs" role="tablist">
        <button type="button" role="tab" aria-selected={mode === 'signup'} className={mode === 'signup' ? 'on' : ''} onClick={() => setMode('signup')}>{t('Create account')}</button>
        <button type="button" role="tab" aria-selected={mode === 'signin'} className={mode === 'signin' ? 'on' : ''} onClick={() => setMode('signin')}>{t('Sign in')}</button>
      </div>
      {mode === 'signup' && (
        <label>{t('Display name')}<input autoComplete="nickname" value={name} onChange={(e) => setName(e.target.value)} maxLength={40} required /></label>
      )}
      <label>{t('Email')}<input type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required /></label>
      <label>{t('Password')}<input type="password" autoComplete={mode === 'signup' ? 'new-password' : 'current-password'} minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} required /></label>
      {mode === 'signup' && <small className="acct-hint">{t('At least 8 characters.')}</small>}
      {err && <p className="pc-err small">{err}</p>}
      <button className="fc-btn wide" disabled={busy}>{busy ? '…' : mode === 'signup' ? t('Create account') : t('Sign in')}</button>
    </form>
  );
}

/* ---------- Continue with Google ---------- */
declare global { interface Window { google?: { accounts: { id: { initialize: (o: object) => void; renderButton: (el: HTMLElement, o: object) => void } } } } }

let gsi: Promise<string | null> | null = null;
/** Loads Google's sign-in script once, if the server has a client id set up. */
function loadGoogle(): Promise<string | null> {
  gsi ??= fetch('/api/config').then((r) => (r.ok ? r.json() : {})).then((c: { googleClientId?: string | null }) => {
    if (!c.googleClientId) return null;
    return new Promise<string | null>((res) => {
      const s = document.createElement('script');
      s.src = 'https://accounts.google.com/gsi/client'; s.async = true;
      s.onload = () => res(c.googleClientId!); s.onerror = () => res(null);
      document.head.appendChild(s);
    });
  }).catch(() => null);
  return gsi;
}

export function GoogleButton({ onDone }: { onDone?: () => void }) {
  const me = useMe();
  const box = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const meRef = useRef(me); meRef.current = me;
  useEffect(() => {
    let live = true, cleanup = () => {};
    loadGoogle().then((id) => {
      if (!live || !id || !window.google || !box.current) return;
      window.google.accounts.id.initialize({
        client_id: id,
        callback: async ({ credential }: { credential: string }) => {
          const problem = await meRef.current.signInGoogle(credential);
          if (problem) setErr(problem); else onDone?.();
        },
      });
      const dark = document.documentElement.dataset.look === 'dark' || (document.documentElement.dataset.look !== 'light' && matchMedia('(prefers-color-scheme: dark)').matches);
      // Draw the button only once the box has a real width (it can be 0 while a tab is hidden), and redraw if the width changes a lot.
      let drawn = 0;
      const draw = () => {
        const el = box.current; if (!el || !live) return;
        const w = Math.max(200, Math.min(360, el.offsetWidth));
        if (!el.offsetWidth || Math.abs(w - drawn) < 24) return;
        drawn = w; el.innerHTML = '';
        window.google!.accounts.id.renderButton(el, { theme: dark ? 'filled_black' : 'outline', size: 'large', shape: 'pill', text: 'continue_with', width: w, locale: document.documentElement.lang || 'en' });
      };
      draw();
      const ro = new ResizeObserver(draw); ro.observe(box.current); cleanup = () => ro.disconnect();
      setReady(true);
    });
    return () => { live = false; cleanup(); };
  }, []);
  // Instagram, Facebook, TikTok etc. open links in their own browser, where Google blocks sign-in.
  const inApp = /Instagram|FBAN|FBAV|TikTok|musical_ly|Line\/|KAKAOTALK|Snapchat/i.test(navigator.userAgent);
  if (inApp) {
    return <p className="inapp-note">{t('Google sign-in does not work inside Instagram or other app browsers. Tap ⋯ and choose Open in browser, or sign up with email below.')}</p>;
  }
  return (
    <div className={`google-wrap ${ready ? 'on' : ''}`}>
      <div ref={box} className="google-btn" />
      {ready && <span className="or-line">{t('or with email')}</span>}
      {err && <p className="pc-err small">{err}</p>}
    </div>
  );
}

/** Account panel at the top of the Me tab. */
export function AccountCard() {
  const me = useMe();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const leave = async (how: () => Promise<string | null>) => { setBusy(true); setErr(null); const e = await how(); setBusy(false); setErr(e); };
  const [hidden, setHidden] = useState(() => { try { return !!localStorage.getItem('noodle-hide-public'); } catch { return false; } });
  const [formOpen, setFormOpen] = useState(false);
  if (!me.user) {
    return (
      <section className="acct">
        <h2 className="home-title">{t('Your account')}</h2>
        <p className="small">{t('Optional. Syncs your saved noodles, list and check-ins across phone and desktop, adds your ratings to the community score, and lets you add missing noodles.')}</p>
        {formOpen ? <AccountForm /> : <button className="fc-btn wide" onClick={() => setFormOpen(true)}>{t('Sign in or create an account')}</button>}
      </section>
    );
  }
  return (
    <section className="acct">
      <h2 className="home-title">{t('Your account')}</h2>
      <div className="acct-row">
        <span className="acct-avatar" aria-hidden="true">{me.user.name.slice(0, 1).toUpperCase()}</span>
        <span className="acct-who"><b>{me.user.name}</b><small>{me.user.email}</small></span>
        <em className="acct-sync">{me.syncing ? t('Syncing…') : `✓ ${t('Synced')}`}</em>
      </div>
      <div className="chip-wrap">
        <button className="chip sm" onClick={() => shareProfile(me.user!.id, me.user!.name)}>🔗 {t('My profile link')}</button>
        <button className={`chip sm ${hidden ? 'on' : ''}`} onClick={async () => {
          const next = !hidden; setHidden(next);
          try { localStorage.setItem('noodle-hide-public', next ? '1' : ''); } catch { /* ignore */ }
          await fetch('/api/me', { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ hidePublic: next }) }).catch(() => {});
        }}>{hidden ? `🙈 ${t('Hidden from top tasters')}` : `👀 ${t('Hide me from top tasters')}`}</button>
        <button className="chip sm" disabled={busy} onClick={() => leave(me.signOut)}>{t('Sign out')}</button>
        {!confirmDelete
          ? <button className="chip sm" onClick={() => setConfirmDelete(true)}>{t('Delete account')}</button>
          : <button className="chip sm danger" disabled={busy} onClick={() => leave(me.deleteAccount)}>{t('Tap again to delete for good')}</button>}
      </div>
      {err && <p className="pc-err small">{t(err)}</p>}
    </section>
  );
}
