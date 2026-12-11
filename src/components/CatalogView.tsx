import { Progressive } from './Progressive';
import { SubmissionCard, useSubmissions } from './Community';
import { t } from '../i18n';
import { fuzzyMatch, haystack } from '../search';
import { useAutoRoll } from '../motion';
import { useEffect, useMemo, useRef, useState } from 'react';
import catalog from '../data/catalog.json';
import CardDeck from './CardDeck';
import FlashCard, { RecipeSheet } from './FlashCard';
import { pickFromProduct, type Pick } from '../picks';

export interface Offer { store: string; price_aud: number; count: number; url: string | null; on_special: boolean; in_stock?: boolean; multi_unknown?: boolean }
export interface Product {
  id: string; brand: string; name: string; flavour: string | null; origin: string | null;
  format: string; net_weight_g: number | null; image: string | null; offers: Offer[]; ranked_id: string | null;
}

// One chip per brand: shop sub-ranges (Coles Simply, Coles I'M Free From) join their shop, and
// spellings that differ only by spaces or case (Hao Huan Luo / Haohuanluo) join the commonest spelling.
const brandKey = (b: string) => (/^coles\b/i.test(b) ? 'coles' : b.toLowerCase().replace(/[^a-z0-9]/g, ''));
const products: Product[] = (() => {
  const raw = catalog as Product[];
  const counts = new Map<string, Map<string, number>>();
  for (const p of raw) {
    const k = brandKey(p.brand), m = counts.get(k) ?? new Map<string, number>();
    m.set(p.brand, (m.get(p.brand) ?? 0) + 1); counts.set(k, m);
  }
  const canon = new Map([...counts].map(([k, m]) => [k, k === 'coles' ? 'Coles' : [...m].sort((a, b) => b[1] - a[1])[0][0]]));
  return raw.map((p) => ({ ...p, brand: canon.get(brandKey(p.brand)) ?? p.brand }));
})();

// Other names people search by (Chinese/Korean names, nicknames).
const ALSO_KNOWN: Record<string, string> = {
  'Master Kong': 'kang shi fu kangshifu ksf 康师傅',
  'Uni-President': 'tong yi tongyi 统一',
  'Baixiang': 'white elephant bai xiang 白象',
  'Jinmailang': 'jml 今麦郎',
  'Tang Daren': '汤达人',
  'Nongshim': 'nong shim 농심 shin ramyun',
  'Samyang': '삼양 buldak fire noodle',
  'Ottogi': 'otoki 오뚜기',
  'Paldo': '팔도',
  'Wei Lih': 'weilih 维力',
  'Indomie': 'indo mie mi goreng',
};
const perPack = (o: Offer) => o.price_aud / o.count;
const inStock = (o: Offer) => o.in_stock !== false;
// Asian Pantry titles often don't say the pack size, so a price there may be for a multipack.
const packLabel = (o: Offer) => (o.multi_unknown ? t('multipack') : o.count > 1 || o.store !== 'Asian Pantry' ? t('/pack') : t('listing'));
/** Cheapest per pack, preferring listings that are in stock. */
const best = (p: Product) => {
  const known = p.offers.some((o) => !o.multi_unknown) ? p.offers.filter((o) => !o.multi_unknown) : p.offers;
  const pool = known.some(inStock) ? known.filter(inStock) : known;
  return pool.reduce((a, b) => (perPack(b) < perPack(a) ? b : a));
};

/** A brand row that rolls sideways on its own while on screen; any touch pauses it. */
function Carousel({ items, onPick }: { items: Product[]; onPick: (p: Product) => void }) {
  const ref = useAutoRoll<HTMLDivElement>(items.length, 2600);

  return (
    <div className="roll" ref={ref}>
      {items.map((p) => {
        const b = best(p);
        return (
          <button key={p.id} className="pcard" onClick={() => onPick(p)}>
            <div className="pimg">
              {p.image ? <img src={p.image} alt="" loading="lazy" referrerPolicy="no-referrer" onError={(e) => { const el = e.currentTarget; el.style.display = 'none'; el.parentElement?.classList.add('noimg'); }} /> : <span>🍜</span>}
              {p.offers.some((o) => o.on_special) && <i className="tag">{t('Deal')}</i>}
              {!p.offers.some(inStock) && <i className="tag out">{t('sold out')}</i>}
            </div>
            <small className="pbrand">{p.brand}</small>
            <b className="pname">{p.name}</b>
            <small className="pmeta">
              {[p.net_weight_g ? `${p.net_weight_g} g` : null, p.format !== 'packet' ? p.format : null].filter(Boolean).join(' · ')}
            </small>
            <span className="pprice">${perPack(b).toFixed(2)}<small> {packLabel(b)} · {b.store}</small></span>
          </button>
        );
      })}
    </div>
  );
}

export default function CatalogView({ onOpenRanked }: { onOpenRanked: (id: string) => void }) {
  const [q, setQ] = useState('');
  const [brand, setBrand] = useState('All');
  const community = useSubmissions();
  const [recipe, setRecipe] = useState<Pick | null>(null);
  // Ranked noodles open straight into the full page (scores, prices, nutrition, recipe).
  const openPick = (p: Pick) => (p.rankedId ? onOpenRanked(p.rankedId) : setRecipe(p));

  const brands = useMemo(() => {
    const m = new Map<string, number>();
    for (const p of products) m.set(p.brand, (m.get(p.brand) ?? 0) + 1);
    return [...m.entries()].sort((a, b) => b[1] - a[1]);
  }, []);

  const groups = useMemo(() => {
    const term = q.trim().toLowerCase();
    const list = products.filter((p) =>
      (brand === 'All' || p.brand === brand) &&
      (!term || fuzzyMatch(haystack(p.brand, p.name, `${ALSO_KNOWN[p.brand] ?? ''} ${p.flavour ?? ''} ${p.origin ?? ''}`), term)));
    const m = new Map<string, Product[]>();
    for (const p of list) m.set(p.brand, [...(m.get(p.brand) ?? []), p]);
    const rows = [...m.entries()].sort((a, b) => b[1].length - a[1].length);
    // Brands with only one or two noodles share a "More brands" row so the page stays short.
    if (brand !== 'All' || term) return rows;
    const big = rows.filter(([, ps]) => ps.length >= 3);
    const small = rows.filter(([, ps]) => ps.length < 3).flatMap(([, ps]) => ps);
    return small.length ? [...big, ['More brands', small] as [string, Product[]]] : big;
  }, [q, brand]);

  const shownCount = groups.reduce((a, [, ps]) => a + ps.length, 0);
  // Same list between renders, so the card drum doesn't jump back to the first card.
  const deckPicks = useMemo(() => groups.flatMap(([, ps]) => ps).filter((p) => p.image).slice(0, 30).map(pickFromProduct), [groups]);

  if (!products.length) return <p className="empty">{t('Catalog is loading in soon.')}</p>;

  return (
    <div className="catalog">
      <p className="chart-hint">
        {t('{n} instant noodles found at Aussie grocers and online shops. Rows roll on their own; swipe to browse, tap for prices.', { n: products.length })}
      </p>
      <input className="search" placeholder={t('Search all noodles: brand, flavour…')} value={q} onChange={(e) => setQ(e.target.value)} />
      <div className="chipscroll brandchips">
        <button className={`chip sm ${brand === 'All' ? 'on' : ''}`} onClick={() => setBrand('All')}>{t('All')} {products.length}</button>
        {brands.map(([b, c]) => (
          <button key={b} className={`chip sm ${brand === b ? 'on' : ''}`} onClick={() => setBrand(b)}>{b} {c}</button>
        ))}
      </div>
      {q && <p className="small">{t('{n} match. Swipe through them, or scroll for every brand row.', { n: shownCount })}</p>}
      {q && shownCount > 0 && (
        <CardDeck
          items={deckPicks}
          keyOf={(p) => p.key}
          label={t('Search results')}
          render={(p) => <FlashCard p={p} onOpen={openPick} />}
        />
      )}

      {!q && community && community.length > 0 && (
        <section className="brandrow">
          <h3>{t('Added by the community')} <small>{community.length}</small></h3>
          <div className="roll">{community.map((c) => <SubmissionCard key={c.id} s={c} />)}</div>
        </section>
      )}

      <Progressive items={groups} first={4} step={4}>{([b, ps]) => (
        <section key={b} className="brandrow">
          <h3>{b === 'More brands' ? t('More brands') : b} <small>{ps.length}</small></h3>
          <Carousel items={ps} onPick={(p) => openPick(pickFromProduct(p))} />
        </section>
      )}</Progressive>
      {!groups.length && <p className="empty">{t('Nothing matches. Try another word.')}</p>}

      {recipe && <RecipeSheet p={recipe} onClose={() => setRecipe(null)} onOpenRanked={onOpenRanked} />}
    </div>
  );
}
