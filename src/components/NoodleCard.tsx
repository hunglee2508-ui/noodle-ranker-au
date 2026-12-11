import { memo } from 'react';
import { t } from '../i18n';
import type { ScoredNoodle } from '../types';
import { Thumb, ScoreBadge, HeatMeter } from './ui';
import { priceBoard } from '../prices';
import { useMe } from '../me';
import photos from '../data/photos.json';

const photoOf = photos as Record<string, string>;

const money = (x: number | null) => (x == null ? '—' : `$${x.toFixed(2)}`);


// Memo: opening or closing a noodle page doesn't redraw the whole ranked list.
export default memo(function NoodleCard({
  n, rank, sort, special, onOpen: openId,
}: { n: ScoredNoodle; rank: number; sort: string; special?: boolean; onOpen: (id: string) => void }) {
  const onOpen = () => openId(n.id);
  const headline =
    sort === 'taste' ? n.scores.taste
    : sort === 'value' ? n.scores.value
    : sort === 'health' ? n.scores.health
    : n.scores.overall;

  const me = useMe();
  const board = priceBoard(n, me.prices);
  const low = board.cheapest;
  const mine = board.rows.filter((r) => me.myStores.includes(r.store) && r.inStock)[0];
  const storeCount = board.rows.length + board.instore.length;

  return (
    <li className="row" data-peek={`r-${n.id}`} onClick={onOpen} tabIndex={0} onKeyDown={(e) => { if (e.key === 'Enter') onOpen(); }}>
      <span className={`row-rank ${rank <= 3 ? 'top' : ''}`}>{rank}</span>
      <Thumb src={photoOf[n.id]} brand={n.brand} name={n.name} className="row-thumb" vt={n.id} />
      <div className="row-body">
        <small className="row-brand">{n.brand.replace(/\s*\(.*\)\s*/, '')}</small>
        <h3 className="row-name">{n.name.replace(/\s*\([^)]*[\u4e00-\u9fff][^)]*\)\s*/, '')}</h3>
        <div className="row-meta">
          <b>{money(low?.perPack ?? n.scores.unitPrice)}</b>
          {low ? <span>{low.store}</span> : n.scores.unitPrice != null && <span>{n.stores?.length === 1 ? n.stores[0] : t('usual price')}</span>}
          {storeCount > 1 && <span className="row-stores">{t('{n} stores', { n: storeCount })}</span>}
          {n.spice > 0 && <HeatMeter level={n.spice} compact />}
          {special && <span className="row-deal">{t('Deal')}</span>}
          {n.vegan ? <span title={t('Vegan')}>🥦</span> : n.vegetarian && <span title={t('Vegetarian')}>🌱</span>}
          {n.halal && <span title={t('Halal')}>☪️</span>}
        </div>
        {mine && mine !== low && (
          <div className="row-mine">★ {mine.store}: {money(mine.perPack)} <em>+{money(mine.perPack - (low?.perPack ?? 0))}</em></div>
        )}
        <div className="row-mini" aria-label={t('Taste, value and health')}>
          <Mini label="Taste" v={n.scores.taste} /><Mini label="Value" v={n.scores.value} /><Mini label="Health" v={n.scores.health} />
        </div>
      </div>
      <ScoreBadge score={headline} />
    </li>
  );
});

function Mini({ label, v }: { label: string; v: number | null }) {
  return <span className={`mini ${label.toLowerCase()}`}><i style={{ width: `${v ?? 0}%` }} />{t(label)}</span>;
}
