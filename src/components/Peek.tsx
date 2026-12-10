import { useEffect, useState } from 'react';
import { haptic } from '../haptics';
import { t } from '../i18n';
import { useMe, resolvePick } from '../me';
import { play } from '../sound';
import type { ScoredNoodle } from '../types';
import type { Pick } from '../picks';
import { Thumb, ScoreBadge, HeatMeter } from './ui';

/** Quick look after a long press: photo, score, price and the main actions, without opening the full page. */
export function Peek({ scored, onOpenRanked, onOpenPick }: { scored: ScoredNoodle[]; onOpenRanked: (id: string) => void; onOpenPick: (p: Pick) => void }) {
  const me = useMe();
  const [key, setKey] = useState<string | null>(null);
  const [flash, setFlash] = useState<string | null>(null);
  useEffect(() => {
    const h = (e: Event) => { setKey((e as CustomEvent<string>).detail); play('pop'); };
    window.addEventListener('noodle-peek', h);
    return () => window.removeEventListener('noodle-peek', h);
  }, []);
  if (!key) return null;
  const p = resolvePick(key, scored);
  if (!p) return null;
  const n = p.rankedId ? scored.find((x) => x.id === p.rankedId) : null;
  const close = () => setKey(null);
  const did = (msg: string) => { setFlash(msg); haptic(10); window.setTimeout(() => { setFlash(null); close(); }, 650); };
  return (
    <div className="peek-back" onClick={close}>
      <div className="peek" role="dialog" aria-label={p.name} onClick={(e) => e.stopPropagation()}>
        <Thumb src={p.image} brand={p.brand} name={p.name} className="peek-img" />
        <div className="peek-head">
          <span><small>{p.brand}</small><b>{p.name}</b>
            <em>{p.price != null ? `$${p.price.toFixed(2)} ${t('a pack')}` : ''}{p.store ? ` · ${p.store}` : ''}</em></span>
          {p.score != null && <ScoreBadge score={p.score} />}
        </div>
        {n && <HeatMeter level={n.spice} />}
        {flash ? <p className="peek-flash">{flash}</p> : (
          <div className="peek-actions">
            <button onClick={() => { me.toggleFav(p.key); play('pop'); did(me.isFav(p.key) ? t('Removed') : `♥ ${t('Saved')}`); }}>{me.isFav(p.key) ? '♥' : '♡'}<span>{me.isFav(p.key) ? t('Saved') : t('Save')}</span></button>
            <button onClick={() => { me.toggleList(p.key); play('tick'); did(me.inList(p.key) ? t('Removed') : `🛒 ${t('On list')}`); }}>🛒<span>{me.inList(p.key) ? t('On list') : t('Add to list')}</span></button>
            <button onClick={() => { me.ate(p.key, p.price ?? null); play('slurp'); did(`🔥 ${t('Logged!')}`); }}>🍜<span>{t('Ate one')}</span></button>
            <button onClick={() => { close(); if (p.rankedId) onOpenRanked(p.rankedId); else onOpenPick(p); }}>↗<span>{t('Open')}</span></button>
          </div>
        )}
      </div>
    </div>
  );
}
