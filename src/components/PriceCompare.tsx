import { useState } from 'react';
import type { Noodle } from '../types';
import { priceBoard, LOG_STORES, storeSearchUrl } from '../prices';
import { useMe } from '../me';
import shops from '../data/shops.json';

const money = (x: number) => `$${x.toFixed(2)}`;
const mapsFor = (store: string) => {
  const s = (shops as { name: string; area: string }[]).find((x) => x.name.toLowerCase().startsWith(store.toLowerCase()));
  const q = s ? `${s.name} ${s.area}` : `${store} Sydney`;
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`;
};

/** Every store's price for one noodle, side by side, with the gap to the cheapest. */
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

  const save = () => {
    const p = Number(price), c = Math.max(1, Number(count) || 1);
    if (!(p > 0)) return;
    me.logPrice({ key, store, price: p, count: c, date: new Date().toISOString().slice(0, 10) });
    setPrice(''); setOpen(false);
  };

  return (
    <section className="pc">
      <div className="pc-head">
        <h4>Compare prices</h4>
        <small>Per pack, cheapest first</small>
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
                  <b>{r.url ? <a className="pc-link" href={r.url} target="_blank" rel="noreferrer">{r.store}</a> : r.store}{mineStore && <span className="pc-mine" title="One of your stores">★</span>}</b>
                  <small>
                    {r.label}
                    {r.deal && <em className="pc-deal">Deal</em>}
                    {!r.inStock && <em className="pc-out">Sold out</em>}
                    {r.mine && <em className="pc-you">You, {r.mine.slice(5).split('-').reverse().join('/')}</em>}
                  </small>
                  <span className="pc-bar"><i style={{ width: `${high ? Math.max(8, (r.perPack / high) * 100) : 0}%` }} /></span>
                </div>
                <div className="pc-price">
                  <b>{money(r.perPack)}</b>
                  {isLow ? <small className="pc-best">Cheapest</small>
                    : <small className="pc-diff">+{money(diff)}{low ? ` (+${Math.round((diff / low) * 100)}%)` : ''}</small>}
                </div>
                <div className="pc-go">
                  {r.url ? <a href={r.url} target="_blank" rel="noreferrer" aria-label={`Open ${r.store} listing`}>↗</a>
                    : r.mine ? <button aria-label={`Remove your ${r.store} price`} onClick={() => me.removePrice(key, r.store)}>×</button>
                    : null}
                </div>
              </li>
            );
          })}
        </ul>
      ) : <p className="small">No online prices yet. Log one below if you see it in a shop.</p>}

      {board.instore.length > 0 && (
        <div className="pc-instore">
          <small>Also sold at. 🛒 opens the store's website, 📍 opens Maps:</small>
          <div className="pc-chips">
            {board.instore.map((s) => {
              const web = storeSearchUrl(s, n);
              return (
                <a key={s} className="chip sm" href={web ?? mapsFor(s)} target="_blank" rel="noreferrer">
                  {web ? '🛒' : '📍'} {s}
                </a>
              );
            })}
          </div>
        </div>
      )}

      {!open ? (
        <button className="pc-log" onClick={() => setOpen(true)}>Saw it somewhere? Add the price</button>
      ) : (
        <div className="pc-form">
          <label>Store
            <select value={store} onChange={(e) => setStore(e.target.value)}>
              {LOG_STORES.map((s) => <option key={s}>{s}</option>)}
            </select>
          </label>
          <label>Price $
            <input inputMode="decimal" placeholder="1.20" value={price} onChange={(e) => setPrice(e.target.value.replace(/[^\d.]/g, ''))} />
          </label>
          <label>Packs
            <input inputMode="numeric" value={count} onChange={(e) => setCount(e.target.value.replace(/\D/g, ''))} />
          </label>
          <div className="pc-form-actions">
            <button className="chip" onClick={() => setOpen(false)}>Cancel</button>
            <button className="fc-btn" onClick={save} disabled={!(Number(price) > 0)}>Save price</button>
          </div>
          <small>Saved on this phone only.</small>
        </div>
      )}
    </section>
  );
}
