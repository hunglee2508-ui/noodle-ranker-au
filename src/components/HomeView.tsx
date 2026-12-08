import { useMemo, useState } from 'react';
import type { ScoredNoodle } from '../types';
import { MOODS } from '../moods';
import { products, pickFromProduct, pickFromRanked, type Pick } from '../picks';
import CardDeck from './CardDeck';
import { storeName } from '../stores';
import FlashCard, { RecipeSheet } from './FlashCard';

interface Specials { updated: string; items: { id: string; store: string; price_aud: number; count: number; url?: string; note?: string }[] }


export default function HomeView({ scored, specials, onMood, onOpenRanked }: {
  scored: ScoredNoodle[]; specials: Specials | null; onMood: (id: string) => void; onOpenRanked: (id: string) => void;
}) {
  const [open, setOpen] = useState<Pick | null>(null);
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
        <h2 className="home-title">Tonight's picks</h2>
        <p className="home-sub">Deals at Sydney grocers this week. Swipe, or let them roll.</p>
        <CardDeck items={deals} keyOf={(p) => p.key} label="Deals" render={(p) => <FlashCard p={p} onOpen={setOpen} />} />
      </section>

      <section>
        <h2 className="home-title">What are you craving?</h2>
        <div className="sachets">
          {MOODS.map((m) => (
            <button key={m.id} className="sachet" onClick={() => onMood(m.id)}>
              <span>{m.emoji}</span>{m.label}
            </button>
          ))}
        </div>
      </section>

      {notw && (
        <section className="notw" onClick={() => setOpen(notw)}>
          <div className="notw-img">{notw.image ? <img src={notw.image} alt="" referrerPolicy="no-referrer" onError={(e) => { e.currentTarget.style.display = 'none'; e.currentTarget.parentElement?.classList.add('noimg'); }} /> : <span>🍜</span>}</div>
          <div className="notw-body">
            <span className="eyebrow-dark">Noodle of the week</span>
            <h3>{notw.brand} {notw.name}</h3>
            <p>{notw.price != null ? `$${notw.price.toFixed(2)} a pack` : ''}{notw.store ? ` at ${notw.store}` : ''}</p>
            <p className="notw-recipe">Make it: <b>{notw.recipe.title}</b></p>
          </div>
        </section>
      )}

      {open && <RecipeSheet p={open} onClose={() => setOpen(null)} onOpenRanked={onOpenRanked} />}
    </div>
  );
}
