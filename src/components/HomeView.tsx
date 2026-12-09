import { t, rt } from '../i18n';
import { useAutoRoll } from '../motion';
import { useMemo, useState } from 'react';
import type { ScoredNoodle } from '../types';
import { MOODS } from '../moods';
import { products, pickFromProduct, pickFromRanked, type Pick } from '../picks';
import { storeName } from '../stores';
import { RecipeSheet } from './FlashCard';
import { Thumb, ScoreBadge } from './ui';

interface Specials { updated: string; items: { id: string; store: string; price_aud: number; count: number; url?: string; note?: string }[] }


export default function HomeView({ scored, specials, onMood, onOpenRanked }: {
  scored: ScoredNoodle[]; specials: Specials | null; onMood: (id: string) => void; onOpenRanked: (id: string) => void;
}) {
  const [open, setOpen] = useState<Pick | null>(null);
  const railRef = useAutoRoll<HTMLDivElement>(15, 2800);
  const byId = useMemo(() => new Map(scored.map((n) => [n.id, n])), [scored]);

  // Deals: this week's flyer specials first, then store specials from the catalog.
  const deals = useMemo(() => {
    const flyer: Pick[] = (specials?.items ?? []).flatMap((s) => {
      const n = byId.get(s.id);
      if (!n) return [];
      const p = pickFromRanked(n, true, `${s.count > 1 ? `${s.count} for ` : ''}$${s.price_aud.toFixed(2)} at ${storeName(s.store)}${s.note ? ` (${s.note})` : ''}`);
      return [{ ...p, price: s.price_aud / s.count, store: storeName(s.store) }];
    });
    const shop = products
      .filter((p) => p.image && p.offers.some((o) => o.on_special && o.in_stock !== false))
      .sort((a, b) => Number(!!b.ranked_id) - Number(!!a.ranked_id) || b.offers.length - a.offers.length)
      .slice(0, 14)
      .map(pickFromProduct);
    return [...flyer, ...shop];
  }, [specials, byId]);

  // Noodle of the week: best-scoring noodle on a flyer special, else the top-ranked noodle.
  const notw = useMemo(() => {
    const onFlyer = (specials?.items ?? []).map((s) => byId.get(s.id)).filter((n): n is ScoredNoodle => !!n);
    const pool = onFlyer.length ? onFlyer : scored;
    const n = [...pool].sort((a, b) => (b.scores.overall ?? 0) - (a.scores.overall ?? 0))[0];
    return n ? pickFromRanked(n, onFlyer.includes(n)) : null;
  }, [specials, byId, scored]);


  return (
    <div className="home">
      <section>
        <div className="sec-head">
          <h2 className="home-title">{t('Deals this week')}</h2>
          <span className="sec-count">{deals.length}</span>
        </div>
        <div className="rail" role="list" ref={railRef}>
          {deals.map((p) => (
            <button key={p.key} role="listitem" className="dcard" onClick={() => setOpen(p)}>
              <Thumb src={p.image} brand={p.brand} name={p.name} className="dcard-img" />
              {p.special && <i className="dcard-tag">{t('Deal')}</i>}
              <small>{p.brand.replace(/\s*\(.*\)\s*/, '')}</small>
              <b className="dcard-name">{p.name}</b>
              <span className="dcard-price">{p.price != null ? `$${p.price.toFixed(2)}` : '–'}<em>{p.store ?? ''}</em></span>
            </button>
          ))}
        </div>
      </section>

      <section>
        <h2 className="home-title">{t('What are you craving?')}</h2>
        <div className="cravings">
          {MOODS.map((m) => (
            <button key={m.id} className={`crave t-${m.id}`} onClick={() => onMood(m.id)}>
              <span>{m.emoji}</span>{t(m.label)}
            </button>
          ))}
        </div>
      </section>

      {notw && (
        <section>
          <h2 className="home-title">{t('Noodle of the week')}</h2>
          <button className="notw" onClick={() => setOpen(notw)}>
            <Thumb src={notw.image} brand={notw.brand} name={notw.name} className="notw-img" />
            <div className="notw-body">
              <small>{notw.brand}</small>
              <h3>{notw.name}</h3>
              <p>{notw.price != null ? `$${notw.price.toFixed(2)} a pack` : ''}{notw.store ? ` at ${notw.store}` : ''}</p>
              <p className="notw-recipe">{t('Make it:')} <b>{rt(notw.recipe.title)}</b></p>
            </div>
            {notw.score != null && <ScoreBadge score={notw.score} />}
          </button>
        </section>
      )}

      {open && <RecipeSheet p={open} onClose={() => setOpen(null)} onOpenRanked={onOpenRanked} />}
    </div>
  );
}
