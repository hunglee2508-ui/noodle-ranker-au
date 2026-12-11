import { useMemo, useState } from 'react';
import PriceNote from './PriceNote';
import { t } from '../i18n';
import { useMe } from '../me';
import { priceBoard, storeSearchUrl } from '../prices';
import type { ScoredNoodle } from '../types';
import { Thumb, ScoreBadge } from './ui';
import photos from '../data/photos.json';
import { useCity } from '../city';

const photoOf = photos as Record<string, string>;

interface Specials { updated: string; items: { id: string; store: string; price_aud: number; count: number; url?: string; note?: string }[] }

/** The shops people pick from, with a little badge each. */
export const STORES: { name: string; icon: string; kind: string }[] = [
  { name: 'KMall09', icon: '🇰🇷', kind: 'Korean grocer' },
  { name: 'Umall', icon: '🛒', kind: 'Asian supermarket' },
  { name: 'Thai Kee', icon: '🇹🇭', kind: 'Thai & Asian grocer' },
  { name: 'Tong Li', icon: '🏮', kind: 'Asian grocer' },
  { name: 'Gong Grocer', icon: '🥢', kind: 'Asian grocer' },
  { name: 'Asian Pantry', icon: '📦', kind: 'Online' },
  { name: 'Coles', icon: '🔴', kind: 'Supermarket' },
  { name: 'Woolworths', icon: '🟢', kind: 'Supermarket' },
  { name: 'Aldi', icon: '🔵', kind: 'Supermarket' },
  { name: 'IGA', icon: '🟠', kind: 'Supermarket' },
];

interface StoreItem { n: ScoredNoodle; perPack: number | null; deal: boolean; url: string | null; checked?: string | null }

function useStoreItems(store: string, scored: ScoredNoodle[], specials: Specials | null) {
  const me = useMe();
  return useMemo(() => {
    const flyer = new Map((specials?.items ?? []).filter((i) => i.store === store).map((i) => [i.id, i]));
    const priced: StoreItem[] = [], shelf: StoreItem[] = [];
    for (const n of scored) {
      const b = priceBoard(n, me.prices);
      const row = b.rows.find((r) => r.store === store);
      const f = flyer.get(n.id);
      if (row || f) priced.push({ n, perPack: f ? f.price_aud / f.count : row!.perPack, deal: !!f || !!row?.deal, url: row?.url ?? f?.url ?? storeSearchUrl(store, n), checked: row?.checked ?? null });
      else if (b.instore.includes(store) || n.stores.includes(store)) shelf.push({ n, perPack: null, deal: false, url: null });
    }
    const byScore = (a: StoreItem, b: StoreItem) => (b.n.scores.overall ?? 0) - (a.n.scores.overall ?? 0);
    priced.sort((a, b) => Number(b.deal) - Number(a.deal) || byScore(a, b));
    shelf.sort(byScore);
    return { priced, shelf, deals: priced.filter((x) => x.deal) };
  }, [store, scored, specials, me.prices]);
}

/** Home: "Shopping at…?" row of shops. */
export function ShopByStore({ scored, specials, onOpenRanked }: { scored: ScoredNoodle[]; specials: Specials | null; onOpenRanked: (id: string) => void }) {
  const [open, setOpen] = useState<string | null>(null);
  const me = useMe();
  const city = useCity() ?? 'Sydney';
  // Your own shops first; outside Sydney the chains and online shops come before the Sydney-only grocers.
  const local = (k: string) => city === 'Sydney' || k === 'Supermarket' || k === 'Online';
  const list = [...STORES].sort((a, b) => Number(me.myStores.includes(b.name)) - Number(me.myStores.includes(a.name)) || Number(local(b.kind)) - Number(local(a.kind)));
  return (
    <section>
      <h2 className="home-title">{t('Shopping at…?')}</h2>
      <p className="small">{t('Pick a shop to see its noodles and deals.')}</p>
      <div className="store-rail">
        {list.map((s) => (
          <button key={s.name} className="store-chip" onClick={() => setOpen(s.name)}>
            <span className="store-icon" aria-hidden="true">{s.icon}</span>
            <b>{s.name}</b>
            <small>{t(s.kind)}{local(s.kind) ? '' : ` · ${t('Sydney')}`}</small>
          </button>
        ))}
      </div>
      {open && <StoreSheet store={open} scored={scored} specials={specials} onClose={() => setOpen(null)} onOpenRanked={(id) => { setOpen(null); onOpenRanked(id); }} />}
    </section>
  );
}

export function StoreSheet({ store, scored, specials, onClose, onOpenRanked }: { store: string; scored: ScoredNoodle[]; specials: Specials | null; onClose: () => void; onOpenRanked: (id: string) => void }) {
  const { priced, shelf, deals } = useStoreItems(store, scored, specials);
  const meta = STORES.find((s) => s.name === store);
  const [showAll, setShowAll] = useState(false);
  const rest = priced.filter((x) => !x.deal);
  const Row = ({ x }: { x: StoreItem }) => (
    <li>
      <button onClick={() => onOpenRanked(x.n.id)}>
        <Thumb src={photoOf[x.n.id]} brand={x.n.brand} name={x.n.name} className="alt-thumb" />
        <span className="tp-body">
          <small>{x.n.brand.replace(/\s*\(.*\)/, '')}</small>
          <b>{x.n.name.replace(/\s*\([^)]*[一-鿿][^)]*\)/, '')}</b>
          <em>{x.perPack != null ? <>${x.perPack.toFixed(2)} {t('a pack')}</> : t('On the shelf, no online price')}{x.deal && <i className="row-deal">{t('Deal')}</i>}</em>
        </span>
        <ScoreBadge score={x.n.scores.overall} />
      </button>
    </li>
  );
  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet" onClick={(e) => e.stopPropagation()}>
        <button className="close" onClick={onClose} aria-label={t('Close')}>×</button>
        <div className="store-head">
          <span className="store-icon lg" aria-hidden="true">{meta?.icon ?? '🛒'}</span>
          <div><h2>{store}</h2><small>{meta ? t(meta.kind) : ''} · {t('{n} noodles', { n: priced.length + shelf.length })}</small></div>
        </div>
        {priced.length > 0 && <PriceNote dates={priced.map((x) => x.checked)} />}
        {deals.length > 0 && (<>
          <h4>🔥 {t('Deals here this week')}</h4>
          <ul className="top-picks store-list">{deals.map((x) => <Row key={x.n.id} x={x} />)}</ul>
        </>)}
        {rest.length > 0 && (<>
          <h4>{t('Best noodles here')}</h4>
          <ul className="top-picks store-list">{(showAll ? rest : rest.slice(0, 12)).map((x) => <Row key={x.n.id} x={x} />)}</ul>
          {rest.length > 12 && !showAll && <button className="chip sm" onClick={() => setShowAll(true)}>{t('Show all {n}', { n: rest.length })}</button>}
        </>)}
        {shelf.length > 0 && (<>
          <h4>{t('Also on the shelf')}</h4>
          <p className="small">{t('Seen a price here? Open a noodle and tap Log a price. Signed-in prices are shared with everyone.')}</p>
          <ul className="top-picks store-list">{shelf.slice(0, 20).map((x) => <Row key={x.n.id} x={x} />)}</ul>
        </>)}
        {!priced.length && !shelf.length && <p className="small">{t('No noodles listed for this shop yet.')}</p>}
      </div>
    </div>
  );
}
