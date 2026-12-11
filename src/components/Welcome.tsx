import { useEffect, useState } from 'react';
import { t, useLang, LANGS, type Lang } from '../i18n';
import { useMe } from '../me';
import { ScoreBadge } from './ui';
import { TastePicker } from './ForYou';
import { AccountForm } from './Account';

const SEEN = 'noodle-welcome-seen';
type Step = 'off' | 'hello' | 'signup' | 'signin' | 'taste';

/** The bowl from the opening animation, small: top-down ramen with an egg, chilli oil and chopsticks. */
export function BowlMark({ size = 56 }: { size?: number }) {
  return (
    <svg className="bowl-mark" width={size} height={size} viewBox="0 0 160 160" aria-hidden="true">
      <circle cx="80" cy="80" r="66" fill="#FBF3E2" stroke="#2A160B" strokeWidth="6" />
      <circle cx="80" cy="80" r="52" fill="#8B5A2B" />
      <path d="M36 70q11-12 22 0t22 0 22 0 22 0" fill="none" stroke="#F2B33D" strokeWidth="7" strokeLinecap="round" />
      <path d="M32 88q12-12 24 0t24 0 24 0 24 0" fill="none" stroke="#F2B33D" strokeWidth="7" strokeLinecap="round" />
      <path d="M40 106q10-11 20 0t20 0 20 0 20 0" fill="none" stroke="#F2B33D" strokeWidth="7" strokeLinecap="round" />
      <ellipse cx="104" cy="58" rx="19" ry="16" fill="#FFFDF7" stroke="#2A160B" strokeWidth="3" />
      <circle cx="104" cy="59" r="9" fill="#FF9F1C" />
      <circle cx="56" cy="54" r="4" fill="#C8401E" /><circle cx="64" cy="118" r="3.5" fill="#C8401E" /><circle cx="118" cy="98" r="4" fill="#C8401E" />
      <rect x="70" y="2" width="9" height="84" rx="4.5" fill="#A86B34" stroke="#2A160B" strokeWidth="3" transform="rotate(38 74 44)" />
      <rect x="86" y="4" width="9" height="84" rx="4.5" fill="#C8834A" stroke="#2A160B" strokeWidth="3" transform="rotate(44 90 46)" />
    </svg>
  );
}

function Legal() {
  return (
    <p className="hello-legal">
      <a href="/privacy.html">{t('Privacy policy')}</a>
      <a href="/terms.html">{t('Terms of use')}</a>
    </p>
  );
}

/**
 * First open: a welcome screen to create an account or carry on as a guest,
 * then straight into the app. Guests get the whole app; an account adds sync. Taste picks wait
 * on Home's "Get picks made for you" card, so nothing else pops up on the first open.
 */
export default function Welcome() {
  const me = useMe();
  const { lang, setLang } = useLang();
  const [step, setStep] = useState<Step>(() => { try { return localStorage.getItem(SEEN) ? 'off' : 'hello'; } catch { return 'off'; } });
  const done = () => { try { localStorage.setItem(SEEN, '1'); } catch { /* ignore */ } setStep('off'); };

  // Already signed in on this device (a cookie from before): skip the account choice.
  useEffect(() => { if (me.user && (step === 'hello' || step === 'signup' || step === 'signin')) done(); }, [me.user]);
  // Keep the page behind still while the full-screen welcome is up.
  useEffect(() => {
    if (step === 'off' || step === 'taste') return;
    const html = document.documentElement; html.classList.add('hello-lock');
    return () => html.classList.remove('hello-lock');
  }, [step]);

  if (step === 'off') return null;

  if (step === 'taste') {
    return (
      <div className="welcome" role="dialog" aria-modal="true" aria-label={t('What do you like?')}>
        <div className="wel-card">
          <h2>{t('What do you like?')}</h2>
          <TastePicker compact onDone={done} />
          <div className="wel-actions one"><button className="chip" onClick={done}>{t('Later')}</button></div>
        </div>
      </div>
    );
  }

  if (step === 'signup' || step === 'signin') {
    return (
      <div className="hello" role="dialog" aria-modal="true" aria-labelledby="hello-h">
        <div className="hello-in">
          <div className="hello-top">
            <button className="hello-back" onClick={() => setStep('hello')} aria-label={t('Back')}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5 8 12l7 7" /></svg>
            </button>
          </div>
          <div className="hello-main form">
            <h1 id="hello-h">{step === 'signup' ? t('Create your account') : t('Welcome back')}</h1>
            <AccountForm key={step} initialMode={step} onDone={done} />
          </div>
          <Legal />
        </div>
      </div>
    );
  }

  return (
    <div className="hello" role="dialog" aria-modal="true" aria-labelledby="hello-h">
      <div className="hello-in">
        <div className="hello-top">
          <span className="hello-brand"><BowlMark size={44} />Noodle Ranker</span>
          <select className="hello-lang" value={lang} onChange={(e) => setLang(e.target.value as Lang)} aria-label={t('Language')}>
            {LANGS.map((l) => <option key={l.id} value={l.id}>{l.label}</option>)}
          </select>
        </div>
        <div className="hello-main">
          <h1 id="hello-h">{t('Know the noodle before you buy it.')}</h1>
          <p>{t('One score for taste, price and health on every instant noodle in Australia, with prices from shops near you.')}</p>
          <div className="hello-badges" aria-hidden="true"><ScoreBadge score={81} /><ScoreBadge score={66} /><ScoreBadge score={44} /></div>
        </div>
        <div className="hello-actions">
          <button className="hello-btn main" onClick={() => setStep('signup')}>{t('Create account')}</button>
          <button className="hello-btn" onClick={done}>{t('Continue as guest')}</button>
          <button className="hello-signin" onClick={() => setStep('signin')}>{t('I already have an account')}</button>
          <p className="hello-why">{t('An account keeps your streak, favourites and ratings, and syncs them across your devices. You can browse everything without one.')}</p>
          <Legal />
        </div>
      </div>
    </div>
  );
}
