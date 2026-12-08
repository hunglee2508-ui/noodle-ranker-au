import type { Pick } from '../picks';
import { ActionBar } from './Actions';
import { useMe } from '../me';

/** The face of one flash card: photo, name, price, and the easy upgrade recipe. */
export default function FlashCard({ p, onOpen }: { p: Pick; onOpen: (p: Pick) => void }) {
  const me = useMe();
  return (
    <div className="fc">
      <div className="fc-img">
        {p.image ? (
          <img src={p.image} alt="" referrerPolicy="no-referrer" draggable={false}
            onError={(e) => { e.currentTarget.style.display = 'none'; e.currentTarget.parentElement?.classList.add('noimg'); }} />
        ) : <span>🍜</span>}
        {p.special && <i className="tag">special</i>}
        {p.score != null && <b className="fc-score">{p.score}</b>}
        <button className={`fc-heart ${me.isFav(p.key) ? 'on' : ''}`} aria-label={me.isFav(p.key) ? 'Remove from saved' : 'Save'}
          onPointerDown={(e) => e.stopPropagation()} onClick={(e) => { e.stopPropagation(); me.toggleFav(p.key); }}>
          {me.isFav(p.key) ? '♥' : '♡'}
        </button>
      </div>
      <div className="fc-body">
        <small className="pbrand">{p.brand}</small>
        <h4 className="fc-name">{p.name}</h4>
        <div className="fc-price">
          {p.price != null ? <b>${p.price.toFixed(2)}</b> : <b>–</b>}
          <small> /pack{p.store ? ` · ${p.store}` : ''}{p.taste != null ? ` · ${p.taste}★` : ''}</small>
        </div>
        {p.note && <div className="fc-note">{p.note}</div>}
        <div className="fc-recipe">
          <span className="fc-rt">🍳 {p.recipe.title} · {p.recipe.minutes} min</span>
          <div className="fc-adds">{p.recipe.adds.slice(0, 4).map((a) => <span key={a}>{a}</span>)}</div>
        </div>
        <button className="fc-btn" onClick={(e) => { e.stopPropagation(); onOpen(p); }} onPointerDown={(e) => e.stopPropagation()}>
          How to make it →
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
        <button className="close" onClick={onClose} aria-label="Close">×</button>
        {p.image && <img className="sheetimg" src={p.image} alt="" referrerPolicy="no-referrer" />}
        <span className="brand">{p.brand}</span>
        <h2>{p.name}</h2>
        <p className="meta">{p.price != null ? `$${p.price.toFixed(2)} a pack` : ''}{p.store ? ` at ${p.store}` : ''}</p>
        <ActionBar p={p} />
        <h4>🍳 {p.recipe.title} · {p.recipe.minutes} min</h4>
        <div className="fc-adds big">{p.recipe.adds.map((a) => <span key={a}>{a}</span>)}</div>
        <ol className="steps">{p.recipe.steps.map((s) => <li key={s}>{s}</li>)}</ol>
        {p.rankedId && (
          <button className="chip on" style={{ marginTop: 14 }} onClick={() => { onClose(); onOpenRanked(p.rankedId!); }}>
            See taste, nutrition & prices
          </button>
        )}
      </div>
    </div>
  );
}
