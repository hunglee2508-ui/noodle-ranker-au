import { t, rt } from '../i18n';
import type { Pick } from '../picks';
import { ActionBar } from './Actions';
import { useMe } from '../me';
import { Thumb, ScoreBadge } from './ui';
import { products } from '../picks';
import shopsData from '../data/shops.json';
import type { Shop } from '../types';

const SHOPS = shopsData as Shop[];
const KIND_BY_ORIGIN: Record<string, string> = { 'South Korea': 'Korean', Korea: 'Korean', Japan: 'Japanese', Thailand: 'Thai', Vietnam: 'Vietnamese', China: 'Chinese', Taiwan: 'Chinese', 'Hong Kong': 'Chinese' };
const mapsUrl = (s: Shop) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${s.name} ${s.area}`)}`;

/** Where to buy a shop-listed noodle: every online/shelf price we have, cheapest first, and grocers that usually stock its kind. */
function WhereToBuy({ p }: { p: Pick }) {
  const prod = p.key.startsWith('c-') ? products.find((x) => x.id === p.key.slice(2)) : null;
  if (!prod) return null;
  const offers = [...prod.offers].sort((a, b) => Number(!!a.multi_unknown) - Number(!!b.multi_unknown) || a.price_aud / a.count - b.price_aud / b.count);
  const kind = (prod.origin && KIND_BY_ORIGIN[prod.origin]) || null;
  const stockists = SHOPS.filter((s) => s.kind !== 'Online' && (s.kind === kind || s.kind === 'Pan-Asian')).sort((a, b) => Number(b.kind === kind) - Number(a.kind === kind)).slice(0, 4);
  return (
    <>
      <h4>🛒 {t('Where to buy')}</h4>
      <ul className="wtb">
        {offers.map((o, i) => (
          <li key={o.store + o.count}>
            <span><b>{o.store}</b>{o.count > 1 && <small>{t('{n} for {x}', { n: o.count, x: `$${o.price_aud.toFixed(2)}` })}</small>}{o.on_special && <i className="tag">{t('special')}</i>}{o.in_stock === false && <small className="oos">{t('Out of stock')}</small>}</span>
            {o.multi_unknown
              ? <b>${o.price_aud.toFixed(2)}<small> {t('multipack, size not listed')}</small></b>
              : <b className={i === 0 ? 'cheap' : ''}>${(o.price_aud / o.count).toFixed(2)}<small> /{t('pack')}</small></b>}
            {o.url && <a className="wtb-go" href={o.url} target="_blank" rel="noreferrer" aria-label={t('Open {x}', { x: o.store })}>↗</a>}
          </li>
        ))}
      </ul>
      {stockists.length > 0 && (
        <>
          <p className="small">{t('Also worth checking in store:')}</p>
          <div className="chip-wrap">{stockists.map((s) => <a key={s.name + s.area} className="chip sm" href={mapsUrl(s)} target="_blank" rel="noreferrer">📍 {s.name} · {s.area.split(',')[0]}</a>)}</div>
        </>
      )}
      <div className="facts-mini">
        {prod.origin && <span>🌏 {t(prod.origin)}</span>}
        {prod.format && <span>📦 {t(prod.format)}</span>}
        {prod.net_weight_g && <span>⚖️ {prod.net_weight_g} g</span>}
        {prod.flavour && <span>👅 {prod.flavour}</span>}
      </div>
      <p className="small">🧾 {t('No taste score or nutrition panel for this one yet. Scan its barcode in store to add it.')}</p>
    </>
  );
}

/** The face of one flash card: photo, name, price, and the easy upgrade recipe. */
export default function FlashCard({ p, onOpen }: { p: Pick; onOpen: (p: Pick) => void }) {
  const me = useMe();
  return (
    <div className="fc" data-peek={p.key} role="button" tabIndex={0} onClick={() => onOpen(p)} onKeyDown={(e) => { if (e.key === 'Enter') onOpen(p); }}>
      <div className="fc-img">
        <Thumb src={p.image} brand={p.brand} name={p.name} className="fc-thumb" vt={p.rankedId ?? undefined} />
        {p.special && <i className="tag">{t('special')}</i>}
        {p.score != null && <span className="fc-score-wrap"><ScoreBadge score={p.score} size="sm" /></span>}
        <button className={`fc-heart ${me.isFav(p.key) ? 'on' : ''}`} aria-label={me.isFav(p.key) ? t('Remove from saved') : t('Save')}
          onPointerDown={(e) => e.stopPropagation()} onClick={(e) => { e.stopPropagation(); me.toggleFav(p.key); }}>
          {me.isFav(p.key) ? '♥' : '♡'}
        </button>
      </div>
      <div className="fc-body">
        <small className="pbrand">{p.brand}</small>
        <h4 className="fc-name">{p.name.replace(/\s*\([^)]*[\u4e00-\u9fff][^)]*\)/, '')}</h4>
        <div className="fc-price">
          {p.price != null ? <b>${p.price.toFixed(2)}</b> : <b>–</b>}
          <small> /{t('pack')}{p.store ? ` · ${p.store}` : ''}{p.taste != null ? ` · ${p.taste}★` : ''}</small>
        </div>
        {p.note && <div className="fc-note">{p.note}</div>}
        <div className="fc-recipe">
          <span className="fc-rt">🍳 {rt(p.recipe.title)} · {p.recipe.minutes} {t('min')}</span>
          <div className="fc-adds">{p.recipe.adds.slice(0, 3).map((a) => <span key={a}>{rt(a)}</span>)}</div>
        </div>
        <button className="fc-btn" onClick={(e) => { e.stopPropagation(); onOpen(p); }} onPointerDown={(e) => e.stopPropagation()}>
          {p.rankedId ? t('Scores, prices & recipe') : t('Where to buy & recipe')}
        </button>
      </div>
    </div>
  );
}

/** Bottom sheet with the full recipe steps. */
export function RecipeSheet({ p, onClose, onOpenRanked }: { p: Pick; onClose: () => void; onOpenRanked: (id: string) => void }) {
  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet" onClick={(e) => e.stopPropagation()}>
        <button className="close" onClick={onClose} aria-label={t('Close')}>×</button>
        <Thumb src={p.image} brand={p.brand} name={p.name} className="sheet-thumb" />
        <span className="brand">{p.brand}</span>
        <h2>{p.name}</h2>
        <p className="meta">{p.price != null ? `$${p.price.toFixed(2)} ${t('a pack')}` : ''}{p.store ? ` ${t('at {x}', { x: p.store })}` : ''}</p>
        <ActionBar p={p} />
        <WhereToBuy p={p} />
        <h4>🍳 {rt(p.recipe.title)} · {p.recipe.minutes} {t('min')}</h4>
        <div className="fc-adds big">{p.recipe.adds.map((a) => <span key={a}>{rt(a)}</span>)}</div>
        <ol className="steps">{p.recipe.steps.map((s) => <li key={s}>{rt(s)}</li>)}</ol>
        {p.rankedId && (
          <button className="chip on" style={{ marginTop: 14 }} onClick={() => { onClose(); onOpenRanked(p.rankedId!); }}>
            {t('See taste, nutrition & prices')}
          </button>
        )}
      </div>
    </div>
  );
}
