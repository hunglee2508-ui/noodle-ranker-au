import { t, rt } from '../i18n';
import type { Pick } from '../picks';
import { ActionBar } from './Actions';
import { useMe } from '../me';
import { Thumb, ScoreBadge } from './ui';

/** The face of one flash card: photo, name, price, and the easy upgrade recipe. */
export default function FlashCard({ p, onOpen }: { p: Pick; onOpen: (p: Pick) => void }) {
  const me = useMe();
  return (
    <div className="fc">
      <div className="fc-img">
        <Thumb src={p.image} brand={p.brand} name={p.name} className="fc-thumb" />
        {p.special && <i className="tag">{t('special')}</i>}
        {p.score != null && <span className="fc-score-wrap"><ScoreBadge score={p.score} size="sm" /></span>}
        <button className={`fc-heart ${me.isFav(p.key) ? 'on' : ''}`} aria-label={me.isFav(p.key) ? t('Remove from saved') : t('Save')}
          onPointerDown={(e) => e.stopPropagation()} onClick={(e) => { e.stopPropagation(); me.toggleFav(p.key); }}>
          {me.isFav(p.key) ? '♥' : '♡'}
        </button>
      </div>
      <div className="fc-body">
        <small className="pbrand">{p.brand}</small>
        <h4 className="fc-name">{p.name}</h4>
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
          {t('Recipe & details')}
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
