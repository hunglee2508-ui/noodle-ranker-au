import { useState } from 'react';
import { useMe } from '../me';
import { t } from '../i18n';

/** Sign up / sign in form. Used in the Me tab and wherever an action needs an account. */
export function AccountForm({ reason, onDone }: { reason?: string; onDone?: () => void }) {
  const me = useMe();
  const [mode, setMode] = useState<'signup' | 'signin'>('signup');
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

/** Account panel at the top of the Me tab. */
export function AccountCard() {
  const me = useMe();
  const [confirmDelete, setConfirmDelete] = useState(false);
  if (!me.user) {
    return (
      <section className="acct">
        <h2 className="home-title">{t('Your account')}</h2>
        <p className="small">{t('Optional. Syncs your saved noodles, list and check-ins across phone and desktop, adds your ratings to the community score, and lets you add missing noodles.')}</p>
        <AccountForm />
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
        <button className="chip sm" onClick={() => me.signOut()}>{t('Sign out')}</button>
        {!confirmDelete
          ? <button className="chip sm" onClick={() => setConfirmDelete(true)}>{t('Delete account')}</button>
          : <button className="chip sm danger" onClick={() => me.deleteAccount()}>{t('Tap again to delete for good')}</button>}
      </div>
    </section>
  );
}
