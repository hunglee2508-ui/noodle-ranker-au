import { Tip } from './Tip';
import { useMemo, useState } from 'react';
import { t } from '../i18n';
import { useMe, resolvePick, offersFor } from '../me';
import { shareList } from './Community';
import type { ScoredNoodle } from '../types';
import { Thumb } from './ui';
import { SwipeRow, removeFromList } from './Swipe';

const money = (n: number) => `$${n.toFixed(2)}`;

/** The shopping list worked out like a basket: each item at its cheapest shop, grouped by shop. */
export function useBasket(scored: ScoredNoodle[]) {
  const me = useMe();
  return useMemo(() => {
    const items = me.list.map((k) => {
      const pick = resolvePick(k, scored);
      const offers = offersFor(k, scored);
      return { key: k, pick, offers, qty: me.qty?.[k] ?? 1, got: (me.got ?? []).includes(k) };
    }).filter((x) => x.pick);
    const byStore = new Map<string, typeof items>();
    let total = 0, packs = 0;
    for (const it of items) {
      packs += it.qty;
      const store = it.offers[0]?.store ?? t('No price yet');
      if (it.offers[0]) total += it.offers[0].perPack * it.qty;
      byStore.set(store, [...(byStore.get(store) ?? []), it]);
    }
    // One-shop option: the store that stocks the most items, cheapest on ties.
    const stores = new Map<string, { have: number; total: number }>();
    for (const it of items) for (const o of it.offers) {
      const s = stores.get(o.store) ?? { have: 0, total: 0 };
      s.have++; s.total += o.perPack * it.qty; stores.set(o.store, s);
    }
    const oneShop = [...stores.entries()].sort((a, b) => b[1].have - a[1].have || a[1].total - b[1].total)[0] ?? null;
    return { items, groups: [...byStore.entries()], total, packs, oneShop };
  }, [me.list, me.qty, me.got, scored]);
}

/** Floating "basket" bar, like a food-delivery cart: shows when the list has something in it. */
export function CartBar({ scored, onOpenRanked, hidden }: { scored: ScoredNoodle[]; onOpenRanked: (id: string) => void; hidden?: boolean }) {
  const b = useBasket(scored);
  const [open, setOpen] = useState(false);
  if (!b.items.length) return null;
  return (
    <>
      {!hidden && !open && (
        <button className="cart-bar" onClick={() => setOpen(true)} aria-label={t('Open shopping list')}>
          <span className="cart-count">{b.packs}</span>
          <span className="cart-label">{t('View shopping list')}</span>
          <b>{b.total ? money(b.total) : ''}</b>
        </button>
      )}
      {open && <CartSheet scored={scored} onClose={() => setOpen(false)} onOpenRanked={(id) => { setOpen(false); onOpenRanked(id); }} />}
    </>
  );
}

export function CartSheet({ scored, onClose, onOpenRanked }: { scored: ScoredNoodle[]; onClose: () => void; onOpenRanked: (id: string) => void }) {
  const me = useMe();
  const b = useBasket(scored);
  const left = b.items.filter((x) => !x.got).length;
  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet cart-sheet" role="dialog" aria-label={t('Shopping list')} onClick={(e) => e.stopPropagation()}>
        <button className="close" onClick={onClose} aria-label={t('Close')}>×</button>
        <h2>🛒 {t('Shopping list')}</h2>
        <Tip id="cart" icon="🛒">{t('Each noodle sits under the shop where it\'s cheapest. Use − and + for how many, and tap the circle to tick it off while you shop.')}</Tip>
        <p className="small">{b.items.length ? t('{n} packs · {x} at the cheapest shops. Tick things off as you shop.', { n: b.packs, x: money(b.total) }) : t('Your list is empty.')}</p>
        {b.groups.map(([store, items]) => (
          <div key={store} className="cart-group">
            <h4>{store} <small>{money(items.reduce((s, it) => s + (it.offers[0]?.perPack ?? 0) * it.qty, 0))}</small></h4>
            <ul className="cart-items">
              {items.map((it) => {
                const p = it.pick!;
                const per = it.offers[0]?.perPack;
                return (
                  <SwipeRow key={it.key} className={`cart-row ${it.got ? 'got' : ''}`} onRemove={() => removeFromList(me, it.key)}>
                    <button className="cart-tick" onClick={() => me.toggleGot(it.key)} aria-label={it.got ? t('Untick') : t('Tick off')}>{it.got ? '✓' : ''}</button>
                    <button className="cart-main" onClick={() => p.rankedId && onOpenRanked(p.rankedId)}>
                      <Thumb src={p.image} brand={p.brand} name={p.name} className="alt-thumb" />
                      <span><small>{p.brand}</small><b>{p.name}</b>{per != null && <em>{money(per)} {t('a pack')}{it.offers.length > 1 ? ` · ${t('{n} shops', { n: it.offers.length })}` : ''}</em>}</span>
                    </button>
                    <span className="qty">
                      <button onClick={() => (it.qty === 1 ? removeFromList(me, it.key) : me.setQty(it.key, it.qty - 1))} aria-label={it.qty === 1 ? t('Remove') : t('One less')}>{it.qty === 1 ? '🗑' : '−'}</button>
                      <b>{it.qty}</b>
                      <button onClick={() => me.setQty(it.key, it.qty + 1)} aria-label={t('One more')}>+</button>
                    </span>
                  </SwipeRow>
                );
              })}
            </ul>
          </div>
        ))}
        {b.oneShop && b.groups.length > 1 && b.oneShop[1].have === b.items.length && (
          <p className="small cart-one">🏪 {t('Rather one stop? {x} has {n} of {m} items, about {p}.', { x: b.oneShop[0], n: b.oneShop[1].have, m: b.items.length, p: money(b.oneShop[1].total) })}</p>
        )}
        {b.items.length > 0 && (
          <div className="cart-foot">
            <div><small>{left ? t('{n} left to grab', { n: left }) : `🎉 ${t('All done!')}`}</small><b>{money(b.total)}</b></div>
            <div className="chip-wrap">
              <button className="chip" onClick={async () => { try { await shareList(me.list, me.user?.name); } catch (e) { alert((e as Error).message); } }}>↗ {t('Share list')}</button>
              <button className="chip" onClick={() => { if (confirm(t('Clear the whole list?'))) me.clearList(); }}>{t('Clear list')}</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
