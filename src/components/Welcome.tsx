import { useState } from 'react';
import { t } from '../i18n';
import { ScoreBadge } from './ui';
import { Mascot } from './Mascot';
import { TastePicker } from './ForYou';

const SEEN = 'noodle-welcome-seen';

/** Two quick cards on first open: the score (with Scan and deals in one line), then taste. */
export default function Welcome() {
  const [step, setStep] = useState(() => { try { return localStorage.getItem(SEEN) ? -1 : 0; } catch { return -1; } });
  if (step < 0) return null;
  const done = () => { try { localStorage.setItem(SEEN, '1'); } catch { /* ignore */ } setStep(-1); };
  // Two slides only: what the score means, then pick what you like.
  const cards = [
    { art: <span className="wel-badges"><ScoreBadge score={81} /><ScoreBadge score={66} /><ScoreBadge score={44} /></span>, title: t('Every noodle gets a score'), body: t("Taste, price and health in one number. Scan a packet in the shop to see it, and save noodles to hear when they\'re on special.") },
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
