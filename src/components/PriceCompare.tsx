import { locErrorText, AreaPicker, savedArea } from '../geo';
import { getCity } from '../city';
import { t } from '../i18n';
import { useState } from 'react';
import type { Noodle } from '../types';
import { priceBoard, LOG_STORES, storeSearchUrl } from '../prices';
import { useMe } from '../me';
import { dayId, daysBetween } from '../daily';
import shops from '../data/shops.json';
import historyData from '../data/history.json';
import type { Shop } from '../types';
import PriceNote from './PriceNote';

const history = historyData as unknown as Record<string, Record<string, [string, number][]>>;
const SHOPS = shops as Shop[];
const dm = (d: string) => d.slice(5).split('-').reverse().join('/');

/** Straight-line km between two points. */
function km(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const R = 6371, r = Math.PI / 180;
  const x = Math.sin(((b.lat - a.lat) * r) / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(((b.lng - a.lng) * r) / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(x));
}
const CHAINS = ['Coles', 'Woolworths', 'Aldi', 'IGA'];
type Spot = { lat: number; lng: number; area?: string };
let lastSpot: Spot | null = null;
/** Shops this close count as near; past it we only show the single closest one. */
const NEAR_KM = 60;

const money = (x: number) => `$${x.toFixed(2)}`;
const mapsQ = (q: string) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`;
/**
 * Where a named store's 📍 chip goes. A grocer we know goes to its own branch (the nearest one to the
 * picked spot, else one in the picked city), never a search around somewhere else. A chain we don't
 * list goes to a search near the spot, or in the picked city.
 */
function storeMap(store: string, spot: Spot | null): { href: string; city: string | null } {
  const branches = SHOPS.filter((x) => x.lat != null && x.name.toLowerCase().startsWith(store.toLowerCase()));
  if (branches.length) {
    const city = getCity();
    const b = spot
      ? branches.map((x) => ({ x, d: km(spot, { lat: x.lat!, lng: x.lng! }) })).sort((a, c) => a.d - c.d)[0].x
      : branches.find((x) => (x.city ?? 'Sydney') === city) ?? branches[0];
    const far = spot ? km(spot, { lat: b.lat!, lng: b.lng! }) > NEAR_KM : (b.city ?? 'Sydney') !== city;
    return { href: mapsQ(`${b.name === 'KMALL09' ? 'KMall09' : b.name} ${b.area}`), city: far ? b.city ?? 'Sydney' : null };
  }
  return { href: spot ? `https://www.google.com/maps/search/${encodeURIComponent(store)}/@${spot.lat},${spot.lng},13z` : mapsQ(`${store} ${getCity()}`), city: null };
}

/** Every store's price for one noodle, side by side, with the gap to the cheapest. */
/** "checked today", "checked 3 days ago" ... older than a month is flagged. */
function seenAgo(date: string) {
  const days = Math.max(0, daysBetween(date.slice(0, 10), dayId()) || 0);
  const text = days === 0 ? t('checked today') : days === 1 ? t('checked yesterday') : days < 60 ? t('checked {n} days ago', { n: days }) : t('checked {n} months ago', { n: Math.floor(days / 30) });
  return { text, old: days > 30 };
}

export default function PriceCompare({ n }: { n: Noodle }) {
  const me = useMe();
  const key = `r-${n.id}`;
  const board = priceBoard(n, me.prices);
  const low = board.cheapest?.perPack ?? 0;
  const high = Math.max(...board.rows.map((r) => r.perPack), low);
  const [open, setOpen] = useState(false);
  const [store, setStore] = useState(me.myStores[0] ?? 'Thai Kee');
  const [price, setPrice] = useState('');
  const [count, setCount] = useState('1');

  const hist = history[n.id] ?? {};
  const allPoints = Object.entries(hist).flatMap(([st, pts]) => pts.map(([d, p]) => ({ st, d, p })));
  const dates = new Set(allPoints.map((x) => x.d));
  const lowest = allPoints.length ? allPoints.reduce((a, b) => (b.p < a.p ? b : a)) : null;
  const trend = (store: string, now: number) => {
    const pts = hist[store];
    if (!pts || pts.length < 2) return null;
    const prev = pts[pts.length - 2];
    const d = now - prev[1];
    if (Math.abs(d) < 0.01) return null;
    return { up: d > 0, text: `${d > 0 ? '▲' : '▼'} ${money(Math.abs(d))} ${t('since {x}', { x: dm(prev[0]) })}` };
  };

  const [spot, setSpot] = useState<Spot | null>(() => {
    if (lastSpot) return lastSpot;
    const a = savedArea();
    return a ? { lat: a.lat, lng: a.lng, area: a.name } : null;
  });
  const [changing, setChanging] = useState(false);
  const [locErr, setLocErr] = useState<string | null>(null);
  const [locating, setLocating] = useState(false);
  const findNear = () => {
    if (!navigator.geolocation) { setLocErr(t('Location is not available on this device.')); return; }
    setLocating(true); setLocErr(null);
    navigator.geolocation.getCurrentPosition(
      (p) => { lastSpot = { lat: p.coords.latitude, lng: p.coords.longitude }; setSpot(lastSpot); setLocating(false); setChanging(false); },
      (e) => { setLocErr(locErrorText(e)); setLocating(false); },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 600000 },
    );
  };
  const asianStockist = board.instore.some((x) => ['Thai Kee', 'Gong Grocer', 'Tong Li', 'KMall09'].includes(x))
    || board.rows.some((r) => ['KMall09', 'Umall', 'Asian Pantry', 'Asian Grocer Online'].includes(r.store));
  const byDist = spot
    ? SHOPS.filter((x) => x.lat != null && (asianStockist || x.kind !== 'Online'))
        .map((x) => ({ ...x, dist: km(spot, { lat: x.lat!, lng: x.lng! }) }))
        .sort((a, b) => a.dist - b.dist)
    : [];
  // Only shops in reach of the picked spot, so Darwin doesn't list Brisbane. None in reach: show the one closest.
  const inReach = byDist.filter((x) => x.dist <= NEAR_KM);
  const near = (inReach.length ? inReach : byDist).slice(0, inReach.length ? 3 : 1);
  const pickArea = (a: { lat: number; lng: number; name: string }) => { lastSpot = { lat: a.lat, lng: a.lng, area: a.name }; setSpot(lastSpot); setLocErr(null); setChanging(false); };
  const chainsHere = CHAINS.filter((c) => board.rows.some((r) => r.store === c) || board.instore.includes(c));

  const save = () => {
    const p = Number(price), c = Math.max(1, Number(count) || 1);
    if (!(p > 0)) return;
    me.logPrice({ key, store, price: p, count: c, date: dayId() });
    setPrice(''); setOpen(false);
  };

  return (
    <section className="pc">
      <div className="pc-head">
        <h4>{t('Compare prices')}</h4>
        <small>{t('Per pack, cheapest first')}{n.net_weight_g ? ` · ${n.net_weight_g}g ${t('pack')}` : ''}</small>
      </div>

      {board.rows.length > 0 ? (
        <ul className="pc-list">
          {board.rows.map((r) => {
            const diff = r.perPack - low;
            const isLow = r === board.cheapest;
            const mineStore = me.myStores.includes(r.store);
            return (
              <li key={r.store} className={`pc-row ${isLow ? 'low' : ''} ${r.inStock ? '' : 'out'}`}>
                <div className="pc-store">
                  <b>{r.url ? <a className="pc-link" href={r.url} target="_blank" rel="noreferrer">{r.store}</a> : r.store}{mineStore && <span className="pc-mine" title={t('One of your stores')}>★</span>}</b>
                  <small>
                    {r.label}
                    {r.deal && <em className="pc-deal">{t('Deal')}</em>}
                    {!r.inStock && <em className="pc-out">{t('Sold out')}</em>}
                    {(() => { const tr = trend(r.store, r.perPack); return tr ? <em className={`pc-trend ${tr.up ? 'up' : 'down'}`}>{tr.text}</em> : null; })()}
                    {r.mine && <em className="pc-you">{t('You, {x}', { x: r.mine.slice(5).split('-').reverse().join('/') })}</em>}
                    {r.seenBy != null && <em className="pc-seen">👀 {t('seen in store')}</em>}
                    {!r.mine && (r.checked ? <em className={`pc-when ${seenAgo(r.checked).old ? 'old' : ''}`}>{seenAgo(r.checked).text}</em> : <em className="pc-when old">{t('check date not known')}</em>)}
                  </small>
                  <span className="pc-bar"><i style={{ width: `${high ? Math.max(8, (r.perPack / high) * 100) : 0}%` }} /></span>
                </div>
                <div className="pc-price">
                  <b>{money(r.perPack)}</b>
                  {r.per100 != null && <small className="pc-100">{money(r.per100)}/100g</small>}
                  {isLow ? <small className="pc-best">{t('Cheapest_badge')}</small>
                    : diff < 0.005 ? <small className="pc-best">{t('Same price')}</small>
                    : <small className="pc-diff">+{money(diff)}{low ? ` (+${Math.round((diff / low) * 100)}%)` : ''}</small>}
                </div>
                <div className="pc-go">
                  {r.url ? <a href={r.url} target="_blank" rel="noreferrer" aria-label={t('Open {x} listing', { x: r.store })}>↗</a>
                    : r.mine ? <button aria-label={t('Remove your {x} price', { x: r.store })} onClick={() => me.removePrice(key, r.store)}>×</button>
                    : null}
                </div>
              </li>
            );
          })}
        </ul>
      ) : <p className="small">{t('No online prices yet. Log one below if you see it in a shop.')}</p>}
      {board.rows.some((r) => !r.mine) && <PriceNote dates={board.rows.filter((r) => !r.mine).map((r) => r.checked)} />}

      {dates.size > 1 && (() => {
        // Lowest per-pack price on each snapshot date, as a small line.
        const byDate = [...dates].sort().map((d) => ({ d, p: Math.min(...allPoints.filter((x) => x.d === d).map((x) => x.p)) }));
        const lo = Math.min(...byDate.map((x) => x.p)), hi = Math.max(...byDate.map((x) => x.p));
        const W = 280, H = 56, pad = 6;
        const X = (i: number) => pad + (i * (W - pad * 2)) / Math.max(1, byDate.length - 1);
        const Y = (v: number) => (hi === lo ? H / 2 : pad + ((hi - v) * (H - pad * 2)) / (hi - lo));
        const path = byDate.map((x, i) => `${i ? 'L' : 'M'}${X(i).toFixed(1)},${Y(x.p).toFixed(1)}`).join(' ');
        return (
          <figure className="pc-hist" aria-label={t('Price history')}>
            <figcaption>{t('Price history')}</figcaption>
            <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none">
              <path d={path} fill="none" stroke="#E59A12" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
              {byDate.map((x, i) => <circle key={x.d} cx={X(i)} cy={Y(x.p)} r={x.p === lo ? 4 : 2.5} fill={x.p === lo ? '#3F7A2A' : '#E59A12'} />)}
            </svg>
            <div className="pc-hist-axis"><span>{dm(byDate[0].d)}</span><span>{money(hi)} – {money(lo)}</span><span>{dm(byDate[byDate.length - 1].d)}</span></div>
          </figure>
        );
      })()}

      {lowest && dates.size > 1 && (
        <p className="pc-low">{t("Lowest we've seen")}: <b>{money(lowest.p)}</b> {t('at {x} on {d}', { x: lowest.st, d: dm(lowest.d) })}</p>
      )}

      <div className="pc-near">
        {!spot || changing ? (
          <>
            <button className="chip sm" onClick={findNear} disabled={locating}>{locating ? t('Finding you…') : `📍 ${t('Shops near me')}`}</button>
            {locErr && <small className="pc-err">{locErr}</small>}
            <AreaPicker onPick={pickArea} />
            {spot && <button className="pc-change" onClick={() => setChanging(false)}>{t('Cancel')}</button>}
          </>
        ) : (
          <>
            <div className="pc-near-head">
              <small>{spot.area ? t('Near {x}', { x: spot.area }) : (asianStockist ? t('Closest Asian grocers (approx. distance):') : t('Closest grocers (approx. distance):'))}</small>
              <button className="pc-change" onClick={() => setChanging(true)}>{t('Change area')}</button>
            </div>
            <ul>
              {near.map((x) => (
                <li key={x.name + x.area}>
                  <a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${x.name === 'KMALL09' ? 'KMall09' : x.name} ${x.area}`)}`} target="_blank" rel="noreferrer">{x.name === 'KMALL09' ? 'KMall09' : x.name}</a>
                  <span>{x.area}</span><b>{x.dist < 1 ? '< 1' : x.dist < 10 ? x.dist.toFixed(1) : Math.round(x.dist)} {t('km')}</b>
                </li>
              ))}
            </ul>
            {inReach.length === 1 && <small className="pc-note">{t('Only one grocer we know near here so far.')}</small>}
            {!inReach.length && near.length > 0 && <small className="pc-note">{t('Nothing we know within {n} km, this is the closest.', { n: NEAR_KM })}</small>}
            {chainsHere.length > 0 && (
              <div className="pc-chips">
                {chainsHere.map((c) => (
                  <a key={c} className="chip sm" href={`https://www.google.com/maps/search/${encodeURIComponent(c + ' supermarket')}/@${spot.lat},${spot.lng},14z`} target="_blank" rel="noreferrer">📍 {t('Nearest {x}', { x: c })}</a>
                ))}
              </div>
            )}
          </>
        )}
      </div>

      {board.instore.length > 0 && (
        <div className="pc-instore">
          <small>{t("Also sold at. 🛒 opens the store's website, 📍 opens Maps:")}</small>
          <div className="pc-chips">
            {board.instore.map((s) => {
              const web = storeSearchUrl(s, n);
              const m = storeMap(s, spot);
              return (
                <a key={s} className="chip sm" href={web ?? m.href} target="_blank" rel="noreferrer">
                  {web ? '🛒' : '📍'} {s}{!web && m.city ? ` · ${t(m.city)}` : ''}
                </a>
              );
            })}
          </div>
        </div>
      )}

      {!open ? (
        <button className="pc-log" onClick={() => setOpen(true)}>{t('Saw it somewhere? Add the price')}</button>
      ) : (
        <div className="pc-form">
          <label>{t('Store')}
            <select value={store} onChange={(e) => setStore(e.target.value)}>
              {LOG_STORES.map((s) => <option key={s}>{s}</option>)}
            </select>
          </label>
          <label>{t('Price')} $
            <input inputMode="decimal" placeholder="1.20" value={price} onChange={(e) => setPrice(e.target.value.replace(/[^\d.]/g, ''))} />
          </label>
          <label>{t('Packs')}
            <input inputMode="numeric" value={count} onChange={(e) => setCount(e.target.value.replace(/\D/g, ''))} />
          </label>
          <div className="pc-form-actions">
            <button className="chip" onClick={() => setOpen(false)}>{t('Cancel')}</button>
            <button className="fc-btn" onClick={save} disabled={!(Number(price) > 0)}>{t('Save price')}</button>
          </div>
          <small>{(me.user ? t('Shared with everyone, so they see shelf prices too.') : t('Saved on this phone only. Sign in to share it with everyone.'))}</small>
        </div>
      )}
    </section>
  );
}
