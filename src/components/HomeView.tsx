import { useMemo, useState } from 'react';
import type { ScoredNoodle } from '../types';
import { MOODS } from '../moods';
import { products, pickFromProduct, pickFromRanked, type Pick } from '../picks';
import CardDeck from './CardDeck';
import FlashCard, { RecipeSheet } from './FlashCard';
import ReelsFeed from './ReelsFeed';

interface Specials { updated: string; items: { id: string; store: string; price_aud: number; count: number; url?: string; note?: string }[] }

const STORE_LINKS = [
  { name: 'KMall09', what: 'Weekly flyer per branch (City, Bankstown, Lidcombe, Eastwood)', url: 'https://www.instagram.com/kmall09/' },
  { name: 'Komart', what: 'North Strathfield & North Rocks events and deals', url: 'https://www.instagram.com/komart_sydney/' },
  { name: 'Gong Grocer', what: 'World Square: new arrivals and giveaways', url: 'https://www.instagram.com/gonggrocer/' },
  { name: 'Umall', what: 'Online Asian grocer, lots of noodle specials', url: 'https://www.umall.com.au/' },
];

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
      const p = pickFromRanked(n, true, `${s.count > 1 ? `${s.count} for ` : ''}$${s.price_aud.toFixed(2)} at ${s.store}${s.note ? ` (${s.note})` : ''}`);
      return [{ ...p, price: s.price_aud / s.count, store: s.store }];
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

  const specialCounts = useMemo(() => {
    const m = new Map<string, number>();
    for (const p of products) for (const o of p.offers) if (o.on_special) m.set(o.store, (m.get(o.store) ?? 0) + 1);
    return m;
  }, []);

  return (
    <div className="home">
      <section>
        <h2 className="sec-title">🔥 Deals this week</h2>
        <p className="small">{specials ? `Flyers checked ${specials.updated}.` : ''} Store specials from Umall, KMall09 and Coles.</p>
        <CardDeck items={deals} keyOf={(p) => p.key} label="Deals" render={(p) => <FlashCard p={p} onOpen={setOpen} />} />
      </section>

      {notw && (
        <section className="notw" onClick={() => setOpen(notw)}>
          <div className="notw-img">{notw.image ? <img src={notw.image} alt="" referrerPolicy="no-referrer" onError={(e) => { e.currentTarget.style.display = 'none'; e.currentTarget.parentElement?.classList.add('noimg'); }} /> : <span>🍜</span>}</div>
          <div className="notw-body">
            <span className="eyebrow-dark">⭐ Noodle of the week</span>
            <h3>{notw.brand} {notw.name}</h3>
            <p>{notw.score != null ? `Scores ${notw.score}/100` : ''}{notw.price != null ? ` · $${notw.price.toFixed(2)} a pack` : ''}{notw.store ? ` at ${notw.store}` : ''}</p>
            <p className="notw-recipe">Try it as: <b>{notw.recipe.title}</b> with {notw.recipe.adds.slice(0, 3).join(', ').toLowerCase()}.</p>
          </div>
        </section>
      )}

      <section>
        <h2 className="sec-title">What are you feeling?</h2>
        <div className="mood-grid">
          {MOODS.map((m) => (
            <button key={m.id} className="mood-tile" onClick={() => onMood(m.id)}>
              <span className="mt-emoji">{m.emoji}</span>
              <b>{m.label}</b>
              <small>{m.blurb}</small>
            </button>
          ))}
        </div>
      </section>

      <section>
        <h2 className="sec-title">🛒 At the stores</h2>
        <ul className="store-news">
          {STORE_LINKS.map((s) => (
            <li key={s.name}>
              <a href={s.url} target="_blank" rel="noreferrer">
                <b>{s.name}</b>
                <span>{s.what}</span>
                {specialCounts.get(s.name) ? <i className="tag inline">{specialCounts.get(s.name)} noodles on special</i> : null}
              </a>
            </li>
          ))}
        </ul>
      </section>

      <ReelsFeed tags={[]} limit={4} title="📱 What's trending on Instagram" />

      {open && <RecipeSheet p={open} onClose={() => setOpen(null)} onOpenRanked={onOpenRanked} />}
    </div>
  );
}
