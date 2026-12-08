import { useEffect, useMemo, useRef, useState } from 'react';
import catalog from '../data/catalog.json';
import CardDeck from './CardDeck';
import FlashCard, { RecipeSheet } from './FlashCard';
import { pickFromProduct, type Pick } from '../picks';
import { ActionBar } from './Actions';

export interface Offer { store: string; price_aud: number; count: number; url: string | null; on_special: boolean; in_stock?: boolean }
export interface Product {
  id: string; brand: string; name: string; flavour: string | null; origin: string | null;
  format: string; net_weight_g: number | null; image: string | null; offers: Offer[]; ranked_id: string | null;
}

const products = catalog as Product[];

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
const packLabel = (o: Offer) => (o.count > 1 || o.store !== 'Asian Pantry' ? '/pack' : 'listing');
/** Cheapest per pack, preferring listings that are in stock. */
const best = (p: Product) => {
  const pool = p.offers.some(inStock) ? p.offers.filter(inStock) : p.offers;
  return pool.reduce((a, b) => (perPack(b) < perPack(a) ? b : a));
};
const reduceMotion = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/** A brand row that rolls sideways on its own while on screen; any touch pauses it. */
function Carousel({ items, onPick }: { items: Product[]; onPick: (p: Product) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const paused = useRef(false);
  const visible = useRef(false);

  useEffect(() => {
    const el = ref.current;
    if (!el || reduceMotion || items.length < 3) return;
    const io = new IntersectionObserver(([e]) => { visible.current = e.isIntersecting; }, { threshold: 0.4 });
    io.observe(el);
    const pause = () => {
      paused.current = true;
      window.clearTimeout(resume);
      resume = window.setTimeout(() => { paused.current = false; }, 6000);
    };
    let resume = 0;
    el.addEventListener('pointerdown', pause);
    el.addEventListener('wheel', pause, { passive: true });
    el.addEventListener('touchstart', pause, { passive: true });
    const tick = window.setInterval(() => {
      if (paused.current || !visible.current || document.hidden) return;
      const card = el.firstElementChild as HTMLElement | null;
      const step = card ? card.offsetWidth + 12 : 180;
      const atEnd = el.scrollLeft + el.clientWidth >= el.scrollWidth - 4;
      el.scrollTo({ left: atEnd ? 0 : el.scrollLeft + step, behavior: 'smooth' });
    }, 2600);
    return () => {
      io.disconnect();
      window.clearInterval(tick);
      window.clearTimeout(resume);
      el.removeEventListener('pointerdown', pause);
      el.removeEventListener('wheel', pause);
      el.removeEventListener('touchstart', pause);
    };
  }, [items]);

  return (
    <div className="roll" ref={ref}>
      {items.map((p) => {
        const b = best(p);
        return (
          <button key={p.id} className="pcard" onClick={() => onPick(p)}>
            <div className="pimg">
              {p.image ? <img src={p.image} alt="" loading="lazy" referrerPolicy="no-referrer" onError={(e) => { const el = e.currentTarget; el.style.display = 'none'; el.parentElement?.classList.add('noimg'); }} /> : <span>🍜</span>}
              {p.offers.some((o) => o.on_special) && <i className="tag">special</i>}
              {!p.offers.some(inStock) && <i className="tag out">sold out</i>}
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
  const [picked, setPicked] = useState<Product | null>(null);
  const [recipe, setRecipe] = useState<Pick | null>(null);

  const brands = useMemo(() => {
    const m = new Map<string, number>();
    for (const p of products) m.set(p.brand, (m.get(p.brand) ?? 0) + 1);
    return [...m.entries()].sort((a, b) => b[1] - a[1]);
  }, []);

  const groups = useMemo(() => {
    const t = q.trim().toLowerCase();
    const list = products.filter((p) =>
      (brand === 'All' || p.brand === brand) &&
      (!t || `${p.brand} ${ALSO_KNOWN[p.brand] ?? ''} ${p.name} ${p.flavour ?? ''} ${p.origin ?? ''}`.toLowerCase().includes(t)));
    const m = new Map<string, Product[]>();
    for (const p of list) m.set(p.brand, [...(m.get(p.brand) ?? []), p]);
    const rows = [...m.entries()].sort((a, b) => b[1].length - a[1].length);
    // Brands with only one or two noodles share a "More brands" row so the page stays short.
    if (brand !== 'All' || t) return rows;
    const big = rows.filter(([, ps]) => ps.length >= 3);
    const small = rows.filter(([, ps]) => ps.length < 3).flatMap(([, ps]) => ps);
    return small.length ? [...big, ['More brands', small] as [string, Product[]]] : big;
  }, [q, brand]);

  const shownCount = groups.reduce((a, [, ps]) => a + ps.length, 0);

  if (!products.length) return <p className="empty">Catalog is loading in soon.</p>;

  return (
    <div className="catalog">
      <p className="chart-hint">
        {products.length} instant noodles found at Sydney grocers and online shops. Rows roll on their own; swipe to browse, tap for prices.
      </p>
      <input className="search" placeholder="Search all noodles: brand, flavour…" value={q} onChange={(e) => setQ(e.target.value)} />
      <div className="chipscroll brandchips">
        <button className={`chip sm ${brand === 'All' ? 'on' : ''}`} onClick={() => setBrand('All')}>All {products.length}</button>
        {brands.map(([b, c]) => (
          <button key={b} className={`chip sm ${brand === b ? 'on' : ''}`} onClick={() => setBrand(b)}>{b} {c}</button>
        ))}
      </div>
      {q && <p className="small">{shownCount} match. Swipe through them, or scroll for every brand row.</p>}
      {q && shownCount > 0 && (
        <CardDeck
          items={groups.flatMap(([, ps]) => ps).filter((p) => p.image).slice(0, 30).map(pickFromProduct)}
          keyOf={(p) => p.key}
          label="Search results"
          render={(p) => <FlashCard p={p} onOpen={setRecipe} />}
        />
      )}

      {groups.map(([b, ps]) => (
        <section key={b} className="brandrow">
          <h3>{b} <small>{ps.length}</small></h3>
          <Carousel items={ps} onPick={setPicked} />
        </section>
      ))}
      {!groups.length && <p className="empty">Nothing matches. Try another word.</p>}

      {recipe && <RecipeSheet p={recipe} onClose={() => setRecipe(null)} onOpenRanked={onOpenRanked} />}
      {picked && (
        <div className="sheet-backdrop" onClick={() => setPicked(null)}>
          <div className="sheet" onClick={(e) => e.stopPropagation()}>
            <button className="close" onClick={() => setPicked(null)} aria-label="Close">×</button>
            {picked.image && <img className="sheetimg" src={picked.image} alt="" referrerPolicy="no-referrer" />}
            <span className="brand">{picked.brand}</span>
            <h2>{picked.name}</h2>
            <p className="meta">
              {[picked.flavour, picked.origin, picked.format, picked.net_weight_g ? `${picked.net_weight_g} g` : null].filter(Boolean).join(' · ')}
            </p>
            <ActionBar p={pickFromProduct(picked)} />
            <h4>Prices</h4>
            <table className="prices">
              <thead><tr><th style={{ textAlign: 'left' }}>Store</th><th>Listing</th><th>Per pack</th></tr></thead>
              <tbody>
                {[...picked.offers].sort((a, b) => perPack(a) - perPack(b)).map((o) => (
                  <tr key={o.store + o.count + o.price_aud}>
                    <td>{o.url ? <a href={o.url} target="_blank" rel="noreferrer">{o.store}</a> : o.store}{o.on_special && ' 🏷'}{!inStock(o) && <small className="soldout"> sold out</small>}</td>
                    <td>{o.count > 1 ? `${o.count} for ` : ''}${o.price_aud.toFixed(2)}</td>
                    <td>${perPack(o).toFixed(2)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {picked.ranked_id && (
              <button className="chip on" style={{ marginTop: 16 }} onClick={() => { const id = picked.ranked_id!; setPicked(null); onOpenRanked(id); }}>
                See ranking, taste & nutrition
              </button>
            )}
            <p className="small">Photos and prices from the store listings. Prices change, check the store.</p>
          </div>
        </div>
      )}
    </div>
  );
}
