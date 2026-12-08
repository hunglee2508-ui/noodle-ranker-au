import type { ScoredNoodle } from '../types';
import { per100g } from '../scoring';
import { ActionBar } from './Actions';
import { pickFromRanked } from '../picks';
import { Thumb, ScoreBadge } from './ui';
import photos from '../data/photos.json';

const photoOf = photos as Record<string, string>;

const fmt = (x: number | null, d = 1) => (x == null ? '—' : x.toFixed(d));

const ROWS: [keyof ScoredNoodle['nutrition_per_pack'], string, string, number][] = [
  ['energy_kj', 'Energy', 'kJ', 0],
  ['protein_g', 'Protein', 'g', 1],
  ['fat_g', 'Fat', 'g', 1],
  ['sat_fat_g', '  Saturated', 'g', 1],
  ['carbs_g', 'Carbs', 'g', 1],
  ['sugars_g', '  Sugars', 'g', 1],
  ['sodium_mg', 'Sodium', 'mg', 0],
];

// Australian adult reference: 2000 mg sodium/day is the suggested dietary target (NHMRC).
const SODIUM_TARGET = 2000;

export default function DetailSheet({ n, onClose }: { n: ScoredNoodle; onClose: () => void }) {
  const sodium = n.nutrition_per_pack.sodium_mg;
  const sodiumPct = sodium != null ? Math.round((sodium / SODIUM_TARGET) * 100) : null;

  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet" onClick={(e) => e.stopPropagation()}>
        <button className="close" onClick={onClose} aria-label="Close">×</button>
        <div className="detail-top">
          <Thumb src={photoOf[n.id]} brand={n.brand} name={n.name} className="detail-thumb" />
          <div>
            <span className="brand">{n.brand}</span>
            <h2>{n.name}</h2>
          </div>
        </div>
        <p className="meta">
          {n.origin} · {n.style ?? ''} {n.format} · {n.flavour ?? ''} · {n.net_weight_g ?? '?'} g
          {n.spice > 0 && ` · ${'🌶'.repeat(n.spice)}`}
        </p>

        <ActionBar p={pickFromRanked(n)} />

        <div className="kpis">
          <div><ScoreBadge score={n.scores.overall} size="lg" /><span>Overall</span></div>
          <div><b>{n.taste_rating != null ? `${n.taste_rating}/5` : '–'}</b><span>Taste</span></div>
          <div><b>{n.scores.unitPrice != null ? `$${n.scores.unitPrice.toFixed(2)}` : '–'}</b><span>Per pack</span></div>
          <div><b>{n.scores.health ?? '–'}</b><span>Health</span></div>
        </div>

        <div className="breakdown">
          {([['Taste', n.scores.taste], ['Value', n.scores.value], ['Health', n.scores.health]] as const).map(([l, v]) => (
            <div key={l} className="bk"><span>{l}</span><div className="track"><div className={`fill ${l.toLowerCase()}`} style={{ width: `${v ?? 0}%` }} /></div><b>{v ?? '–'}</b></div>
          ))}
        </div>

        {sodiumPct != null && (
          <div className="sodium">
            <div className="sodium-head">
              <span>Sodium vs daily target</span><b>{sodiumPct}%</b>
            </div>
            <div className="track big">
              <div className="fill sodiumfill" style={{ width: `${Math.min(100, sodiumPct)}%` }} />
            </div>
            <small>One pack = {sodium} mg of the {SODIUM_TARGET} mg suggested daily target.</small>
          </div>
        )}

        <h4>Nutrition</h4>
        <table>
          <thead><tr><th /><th>Per pack</th><th>Per 100 g</th></tr></thead>
          <tbody>
            {ROWS.map(([k, label, unit, d]) => (
              <tr key={k}>
                <td>{label}</td>
                <td>{fmt(n.nutrition_per_pack[k], d)} {unit}</td>
                <td>{fmt(per100g(n, n.nutrition_per_pack[k]), d)} {unit}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <h4>Where to buy</h4>
        <div className="store-chips">
          {n.stores.map((s) => <span key={s} className="chip">{s}</span>)}
        </div>
        {n.store_prices.length > 0 && (
          <table className="prices">
            <thead><tr><th style={{ textAlign: 'left' }}>Store</th><th>Listing</th><th>Per pack</th></tr></thead>
            <tbody>
              {[...n.store_prices]
                .sort((a, b) => a.price_aud / a.count - b.price_aud / b.count)
                .map((sp) => (
                  <tr key={sp.store + sp.count}>
                    <td>{sp.url ? <a href={sp.url} target="_blank" rel="noreferrer">{sp.store}</a> : sp.store}
                      {sp.on_special && ' 🏷'}</td>
                    <td>{sp.count > 1 ? `${sp.count} for ` : ''}${sp.price_aud.toFixed(2)}</td>
                    <td>${(sp.price_aud / sp.count).toFixed(2)}</td>
                  </tr>
                ))}
            </tbody>
          </table>
        )}
        {n.multipack && (
          <p className="small">
            {`Multipack: ${n.multipack.count} for $${n.multipack.price_aud.toFixed(2)} ($${(n.multipack.price_aud / n.multipack.count).toFixed(2)} each)`}
          </p>
        )}

        {n.notes && <p className="notes">{n.notes}</p>}

        <h4>Sources</h4>
        <ul className="sources">
          {n.price_source && <li><a href={n.price_source} target="_blank" rel="noreferrer">Price</a></li>}
          {n.nutrition_source && <li><a href={n.nutrition_source} target="_blank" rel="noreferrer">Nutrition</a></li>}
          {n.rating_source && <li><a href={n.rating_source} target="_blank" rel="noreferrer">Rating</a></li>}
        </ul>
        <p className="small">Data confidence: {n.confidence}</p>
      </div>
    </div>
  );
}
