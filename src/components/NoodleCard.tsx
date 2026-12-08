import type { ScoredNoodle } from '../types';

const money = (x: number | null) => (x == null ? '—' : `$${x.toFixed(2)}`);

function Bar({ label, value }: { label: string; value: number | null }) {
  return (
    <div className="bar">
      <span>{label}</span>
      <div className="track">
        <div className={`fill ${label.toLowerCase()}`} style={{ width: `${value ?? 0}%` }} />
      </div>
      <b>{value ?? '–'}</b>
    </div>
  );
}

export default function NoodleCard({
  n, rank, sort, special, onOpen,
}: { n: ScoredNoodle; rank: number; sort: string; special?: boolean; onOpen: () => void }) {
  const headline =
    sort === 'taste' ? n.scores.taste
    : sort === 'value' ? n.scores.value
    : sort === 'health' ? n.scores.health
    : n.scores.overall;

  return (
    <li className="card" onClick={onOpen}>
      <div className={`rank ${rank <= 3 ? 'top' : ''}`}>{rank}</div>
      <div className="body">
        <div className="title">
          <span className="brand">{n.brand}</span>
          <h3>{n.name}</h3>
          <div className="meta">
            <span>{n.origin}</span>
            <span>{n.style ?? n.format}{n.format === 'cup' ? ' · cup' : ''}</span>
            {n.flavour && <span>{n.flavour}</span>}
            {n.spice > 0 && <span>{'🌶'.repeat(n.spice)}</span>}
            {special && <span className="special">🏷 special</span>}
            {n.vegetarian && <span>🌱 veg</span>}
            {n.scores.incomplete && <span className="partial">partial data</span>}
          </div>
        </div>
        <div className="price">
          <b>{money(n.scores.unitPrice)}</b>
          <small>{n.scores.pricePer100g != null ? `${money(n.scores.pricePer100g)}/100g` : 'price n/a'}</small>
          {n.scores.cheapestAt && <small className="at">@ {n.scores.cheapestAt}</small>}
        </div>
        <div className="bars">
          <Bar label="Taste" value={n.scores.taste} />
          <Bar label="Value" value={n.scores.value} />
          <Bar label="Health" value={n.scores.health} />
        </div>
        <div className="stores">{n.stores.slice(0, 4).join(' · ')}</div>
      </div>
      <div className="score" title="Score for current sort">{headline ?? '–'}</div>
    </li>
  );
}
