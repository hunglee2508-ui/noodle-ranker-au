import { useMemo, useState } from 'react';
import { haptic } from '../haptics';
import { t } from '../i18n';
import { useMe } from '../me';
import { play } from '../sound';
import type { ScoredNoodle } from '../types';
import { Thumb, ScoreBadge, HEAT_LABELS } from './ui';
import { Mascot } from './Mascot';
import { useFitRail, RailBar } from './RailBar';
import photosData from '../data/photos.json';

const photoOf = photosData as Record<string, string>;
export const TASTE_COUNTRIES: [string, string][] = [
  ['South Korea', '🇰🇷'], ['Japan', '🇯🇵'], ['China', '🇨🇳'], ['Taiwan', '🇹🇼'], ['Hong Kong', '🇭🇰'], ['Thailand', '🇹🇭'],
  ['Vietnam', '🇻🇳'], ['Indonesia', '🇮🇩'], ['Malaysia', '🇲🇾'], ['Singapore', '🇸🇬'],
];

/** Pick favourite countries and how much heat you like. Used in the welcome and from Home. */
export function TastePicker({ onDone, compact = false }: { onDone: () => void; compact?: boolean }) {
  const me = useMe();
  const [countries, setCountries] = useState<string[]>(me.taste?.countries ?? []);
  const [spice, setSpice] = useState(me.taste?.spice ?? 2);
  const toggle = (c: string) => { play('tick'); haptic(6); setCountries((x) => (x.includes(c) ? x.filter((y) => y !== c) : [...x, c])); };
  return (
    <div className={`taste ${compact ? 'compact' : ''}`}>
      <p className="taste-q">{t('Which noodles do you love?')} <small>{t('Pick any')}</small></p>
      <div className="chip-wrap">
        {TASTE_COUNTRIES.map(([c, flag]) => (
          <button key={c} className={`chip sm ${countries.includes(c) ? 'on' : ''}`} onClick={() => toggle(c)}>{flag} {t(c)}</button>
        ))}
      </div>
      <p className="taste-q">{t('How spicy?')} <b className="taste-heat">{'🌶️'.repeat(Math.max(1, spice))} {t(HEAT_LABELS[spice])}</b></p>
      <input className="taste-range" type="range" min={0} max={5} step={1} value={spice} aria-label={t('How spicy?')}
        onChange={(e) => { setSpice(Number(e.target.value)); play('tick'); haptic(4); }} />
      <button className="fc-btn" onClick={() => { me.setTaste({ countries, spice }); play('ding'); onDone(); }}>{t('Show my picks')}</button>
    </div>
  );
}

/** "For you" row on Home, from the taste picker. Before that, a card inviting you to set it. */
export function ForYou({ scored, onOpenRanked }: { scored: ScoredNoodle[]; onOpenRanked: (id: string) => void }) {
  const me = useMe();
  const [editing, setEditing] = useState(false);
  const picks = useMemo(() => {
    const tz = me.taste;
    if (!tz) return [];
    const tried = new Set(me.tried.map((c) => c.key));
    return scored
      .filter((n) => (!tz.countries.length || tz.countries.includes(n.origin)) && Math.abs(n.spice - tz.spice) <= 1)
      .sort((a, b) => Number(tried.has(`r-${a.id}`)) - Number(tried.has(`r-${b.id}`)) || (b.scores.overall ?? 0) - (a.scores.overall ?? 0))
      .slice(0, 10);
  }, [scored, me.taste, me.tried]);
  const fit = useFitRail<HTMLDivElement>(140, 10, picks.length);
  return (
    <section className="for-you">
      {!me.taste ? (
        <button className="fy-invite" onClick={() => setEditing(true)}>
          <Mascot mood="happy" size={64} />
          <span><b>{t('Get picks made for you')}</b><small>{t('Tell us what you like in two taps.')}</small></span>
          <i aria-hidden="true">›</i>
        </button>
      ) : (
        <>
          <div className="sec-head">
            <h2 className="home-title">✨ {t('For you')}</h2>
            <button className="linkish" onClick={() => setEditing(true)}>{t('Change')}</button>
          </div>
          {picks.length ? (
            <><div className="rail fy-rail fit" ref={fit.ref}>
              {picks.map((n) => (
                <button key={n.id} className="fy-card" data-peek={`r-${n.id}`} onClick={() => onOpenRanked(n.id)}>
                  <Thumb src={photoOf[n.id]} brand={n.brand} name={n.name} className="fy-img" vt={n.id} />
                  <span className="fy-score"><ScoreBadge score={n.scores.overall} size="sm" /></span>
                  <small>{n.brand}</small>
                  <b>{n.name}</b>
                  <em>{n.scores.unitPrice != null ? `$${n.scores.unitPrice.toFixed(2)}` : ''} · {'🌶️'.repeat(n.spice) || t('No heat')}</em>
                </button>
              ))}
            </div><RailBar bar={fit.bar} /></>
          ) : <p className="small">{t('Nothing matches yet. Try another country or heat level.')}</p>}
        </>
      )}
      {editing && (
        <div className="sheet-backdrop" onClick={() => setEditing(false)}>
          <div className="sheet" role="dialog" aria-label={t('Your taste')} onClick={(e) => e.stopPropagation()}>
            <button className="close" onClick={() => setEditing(false)} aria-label={t('Close')}>×</button>
            <h2>✨ {t('Your taste')}</h2>
            <TastePicker onDone={() => setEditing(false)} />
          </div>
        </div>
      )}
    </section>
  );
}
