import { useState } from 'react';
import { t } from '../i18n';
import { ScoreBadge } from './ui';
import { Mascot } from './Mascot';
import { TastePicker } from './ForYou';

const SEEN = 'noodle-welcome-seen';

/** Three quick cards on first open: the score, Scan, and Deals. */
export default function Welcome() {
  const [step, setStep] = useState(() => { try { return localStorage.getItem(SEEN) ? -1 : 0; } catch { return -1; } });
  if (step < 0) return null;
  const done = () => { try { localStorage.setItem(SEEN, '1'); } catch { /* ignore */ } setStep(-1); };
  const cards = [
    { art: <span className="wel-badges"><ScoreBadge score={81} /><ScoreBadge score={66} /><ScoreBadge score={44} /></span>, title: t('Every noodle gets a score'), body: t('Taste from thousands of reviews, value from real Aussie prices, health from the nutrition panel. Green ▲ is great, pale ▼ is meh.') },
    { art: <span className="wel-emoji">📷</span>, title: t('Scan any packet'), body: t('Point at the barcode in the shop to see its score and where it is cheaper. Not in the app yet? Add it in a few taps.') },
    { art: <span className="wel-emoji">🏷</span>, title: t('Never miss a deal'), body: t('Specials from Coles, Aldi, KMall09 and Asian grocers every week. Save a noodle and get told when it is on special.') },
    { art: <span className="wel-emoji">👆</span>, title: t('Tap, hold, swipe'), body: t('Tap a noodle for everything about it. Press and hold for a quick look. In Explore, swipe right to save and left to skip. Tilt your phone for a little 3D.') },
    { art: <Mascot mood="party" size={96} />, title: t('What do you like?'), body: '', taste: true },
  ];
  const c = cards[step];
  return (
    <div className="welcome" role="dialog" aria-modal="true" aria-label={t('Welcome')}>
      <div className="wel-card" key={step}>
        <div className="wel-art">{c.art}</div>
        <h2>{c.title}</h2>
        {c.body && <p>{c.body}</p>}
        {'taste' in c && <TastePicker compact onDone={done} />}
        <div className="wel-dots">{cards.map((_, i) => <i key={i} className={i === step ? 'on' : ''} />)}</div>
        <div className="wel-actions">
          <button className="chip" onClick={done}>{'taste' in c ? t('Later') : t('Skip')}</button>
          {!('taste' in c) && (
            <button className="fc-btn" onClick={() => setStep(step + 1)}>{t('Next')}</button>
          )}
        </div>
      </div>
    </div>
  );
}
