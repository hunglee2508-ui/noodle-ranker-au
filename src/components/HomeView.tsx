import { Tip } from './Tip';
import { t, rt } from '../i18n';
import { useAutoRoll } from '../motion';
import { useMemo, useState } from 'react';
import type { ScoredNoodle } from '../types';
import { MOODS } from '../moods';
import { products, pickFromProduct, pickFromRanked, type Pick } from '../picks';
import { storeName } from '../stores';
import { RecipeSheet } from './FlashCard';
import { Thumb, ScoreBadge } from './ui';
import { WeekVote, useVote } from './Social';
import { FriendsStrip } from './Notifs';
import { ShopByStore } from './Stores';
import { TodayStrip } from './Daily';
import { PriceDrop } from './PriceDrop';
import { ForYou } from './ForYou';
import photosData from '../data/photos.json';
const photoOf = photosData as Record<string, string>;

interface Specials { updated: string; items: { id: string; store: string; price_aud: number; count: number; url?: string; note?: string }[] }


export default function HomeView({ scored, specials, onMood, onOpenRanked, onScan, onSeeAll, onOpenShops }: {
  scored: ScoredNoodle[]; specials: Specials | null; onMood: (id: string) => void; onOpenRanked: (id: string) => void; onScan: () => void; onSeeAll: () => void; onOpenShops: () => void;
}) {
  const [open, setOpen] = useState<Pick | null>(null);
  const railRef = useAutoRoll<HTMLDivElement>(15, 2800);
  const byId = useMemo(() => new Map(scored.map((n) => [n.id, n])), [scored]);

  // Deals: this week's flyer specials first, then store specials from the catalog.
  const deals = useMemo(() => {
    const flyer: Pick[] = (specials?.items ?? []).flatMap((s) => {
      const n = byId.get(s.id);
      if (!n) return [];
      const p = pickFromRanked(n, true, `${s.count > 1 ? `${t('{n} for', { n: s.count })} ` : ''}$${s.price_aud.toFixed(2)} ${t('at {x}', { x: storeName(s.store) })}${s.note ? ` (${s.note})` : ''}`);
      const wasTotal = Number((s.note ?? '').match(/was \$([\d.]+)/i)?.[1] ?? NaN);
      return [{ ...p, price: s.price_aud / s.count, store: storeName(s.store), was: Number.isFinite(wasTotal) ? wasTotal / s.count : null }];
    });
    const shop = products
      .filter((p) => p.image && p.offers.some((o) => o.on_special && o.in_stock !== false))
      .sort((a, b) => Number(!!b.ranked_id) - Number(!!a.ranked_id) || b.offers.length - a.offers.length)
      .slice(0, 14)
      .map(pickFromProduct);
    return [...flyer, ...shop];
  }, [specials, byId]);

  const top = useMemo(() => [...scored].filter((n) => !n.scores.incomplete).sort((a, b) => (b.scores.overall ?? 0) - (a.scores.overall ?? 0)).slice(0, 5), [scored]);
  const vote = useVote();
  // Noodle of the week: last week's community vote winner; else best-scoring noodle on a flyer special; else the top-ranked noodle.
  const notw = useMemo(() => {
    const won = vote.v?.winner ? byId.get(vote.v.winner.key.slice(2)) : null;
    if (won) return { ...pickFromRanked(won), voted: vote.v!.winner!.votes };
    const onFlyer = (specials?.items ?? []).map((s) => byId.get(s.id)).filter((n): n is ScoredNoodle => !!n);
    const pool = onFlyer.length ? onFlyer : scored;
    const n = [...pool].sort((a, b) => (b.scores.overall ?? 0) - (a.scores.overall ?? 0))[0];
    return n ? { ...pickFromRanked(n, onFlyer.includes(n)), voted: 0 } : null;
  }, [specials, byId, scored, vote.v?.winner]);


  return (
    <div className="home">
      <Tip id="home" icon="👋">{t('New here? Tap any noodle to see its score, cheapest shop and a quick recipe. In the shop, hit Scan and point at the barcode.')}</Tip>
      <TodayStrip scored={scored} onOpenRanked={onOpenRanked} onOpenShops={onOpenShops} />
      <Tip id="tilt" icon="✨" after="today">{t('Tilt your phone: cards and the header move in 3D. Turn sounds and 3D on or off in Me › Look.')}</Tip>
      <ForYou scored={scored} onOpenRanked={onOpenRanked} />
      <FriendsStrip onOpenRanked={onOpenRanked} />
      <Tip id="today" icon="📅" after="home">{t('The Today row changes every day: guess the noodle, vote in the face-off, keep your streak going. Swipe it sideways for more.')}</Tip>

      <section>
        <div className="sec-head">
          <h2 className="home-title">{t('Deals this week')}</h2>
          <span className="sec-count">{deals.length}</span>
        </div>
        <div className="rail" role="list" ref={railRef}>
          {deals.map((p) => (
            <button key={p.key} role="listitem" className="dcard" data-peek={p.key} onClick={() => (p.rankedId ? onOpenRanked(p.rankedId) : setOpen(p))}>
              <Thumb src={p.image} brand={p.brand} name={p.name} className="dcard-img" vt={p.rankedId ?? undefined} />
              {p.special && <i className="dcard-tag">{t('Deal')}</i>}
              <small>{p.brand.replace(/\s*\(.*\)\s*/, '')}</small>
              <b className="dcard-name">{p.name}</b>
              <span className="dcard-price">{p.price != null ? <PriceDrop now={p.price} was={p.was} /> : '–'}<em>{p.store ?? ''}</em></span>
            </button>
          ))}
        </div>
      </section>

      <section>
        <div className="sec-head">
          <h2 className="home-title">{t('Top picks')}</h2>
          <button className="linkish sec-link" onClick={onSeeAll}>{t('See all')}</button>
        </div>
        <ol className="top-picks">
          {top.map((n, i) => (
            <li key={n.id}>
              <button onClick={() => onOpenRanked(n.id)}>
                <span className="tp-rank">{i + 1}</span>
                <Thumb src={photoOf[n.id]} brand={n.brand} name={n.name} className="alt-thumb" />
                <span className="tp-body"><small>{n.brand.replace(/\s*\(.*\)/, '')}</small><b>{n.name.replace(/\s*\([^)]*[\u4e00-\u9fff][^)]*\)/, '')}</b>
                  <em>{n.scores.unitPrice != null ? `$${n.scores.unitPrice.toFixed(2)}` : ''}{n.scores.cheapestAt ? ` · ${n.scores.cheapestAt}` : ''}</em></span>
                <ScoreBadge score={n.scores.overall} />
              </button>
            </li>
          ))}
        </ol>
      </section>

      <ShopByStore scored={scored} specials={specials} onOpenRanked={onOpenRanked} />

      <button className="scan-cta" onClick={onScan}>
        <span aria-hidden="true">📷</span>
        <span><b>{t('Holding a packet?')}</b><small>{t('Scan the barcode to see its score and the cheapest shop.')}</small></span>
      </button>

      {/* Cravings live on the Explore tab now, to keep Home short. */}

      {notw && (
        <section>
          <h2 className="home-title">{t('Noodle of the week')}</h2>
          <button className="notw" onClick={() => setOpen(notw)}>
            <Thumb src={notw.image} brand={notw.brand} name={notw.name} className="notw-img" />
            <div className="notw-body">
              <small>{notw.brand}</small>
              <h3>{notw.name}</h3>
              <p>{notw.price != null ? `$${notw.price.toFixed(2)} ${t('a pack')}` : ''}{notw.store ? ` ${t('at {x}', { x: notw.store })}` : ''}</p>
              <p className="notw-recipe">{t('Make it:')} <b>{rt(notw.recipe.title)}</b></p>
              {notw.voted > 0 && <p className="notw-votes">🗳️ {t('Voted in by {n} people', { n: notw.voted })}</p>}
            </div>
            {notw.score != null && <ScoreBadge score={notw.score} />}
          </button>
        </section>
      )}

      <WeekVote scored={scored} onOpenRanked={onOpenRanked} vote={vote} />

      {open && <RecipeSheet p={open} onClose={() => setOpen(null)} onOpenRanked={onOpenRanked} />}
    </div>
  );
}
