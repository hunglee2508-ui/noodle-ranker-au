import { useEffect, useMemo, useRef, useState } from 'react';
import { useMe } from '../me';
import { CommunityRating } from './Community';
import { t } from '../i18n';
import { tidyName } from '../localize';
import type { ScoredNoodle } from '../types';
import { per100g } from '../scoring';
import { ActionBar, CheckinSheet } from './Actions';
import { pickFromRanked } from '../picks';
import { Thumb, ScoreBadge, HeatMeter, SkeletonCards } from './ui';
import { CookCard } from './Cook';
import { Mascot } from './Mascot';
import { Tip } from './Tip';
import { BowlGallery } from './Social';
import PriceCompare from './PriceCompare';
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

/** Similar noodles that score better, plus the best cheaper one: Yuka-style "try instead". */
function alternatives(n: ScoredNoodle, all: ScoredNoodle[]) {
  const me = n.scores.overall ?? 0;
  const sim = (x: ScoredNoodle) =>
    (x.flavour && x.flavour === n.flavour ? 2 : 0) + (x.style && x.style === n.style ? 1 : 0) + (x.format === n.format ? 1 : 0) + (x.origin === n.origin ? 1 : 0) + (x.spice === n.spice ? 0.5 : 0);
  const pool = all.filter((x) => x.id !== n.id && (x.scores.overall ?? 0) >= Math.max(me + 3, 55) && sim(x) >= 1.5);
  const better = [...pool].sort((a, b) => sim(b) - sim(a) || (b.scores.overall ?? 0) - (a.scores.overall ?? 0)).slice(0, 3);
  const myPrice = n.scores.unitPrice ?? Infinity;
  const cheaper = all
    .filter((x) => x.id !== n.id && !better.includes(x) && (x.scores.unitPrice ?? Infinity) < myPrice - 0.1 && (x.scores.overall ?? 0) >= me && sim(x) >= 1.5)
    .sort((a, b) => sim(b) - sim(a) || (a.scores.unitPrice ?? 9) - (b.scores.unitPrice ?? 9))[0];
  return { better, cheaper };
}

export default function DetailSheet({ n, onClose, all = [], onOpen }: { n: ScoredNoodle; onClose: () => void; all?: ScoredNoodle[]; onOpen?: (n: ScoredNoodle) => void }) {
  const [rateFirst, setRateFirst] = useState(false);
  // Worked out once per noodle, not again on every scroll.
  const altList = useMemo(() => {
    const alt = alternatives(n, all);
    return [...alt.better.map((x) => ({ x, why: 'Scores higher' })), ...(alt.cheaper ? [{ x: alt.cheaper, why: 'Cheaper, as good' }] : [])];
  }, [n, all]);
  const pick = useMemo(() => pickFromRanked(n), [n]);
  // Open fast: the top of the page shows on the first frame, the parts below the fold
  // (shop prices, recipe, photos, similar, nutrition) are built once the slide-up is done.
  const [full, setFull] = useState(false);
  useEffect(() => { const id = window.setTimeout(() => setFull(true), 400); return () => window.clearTimeout(id); }, []);
  const sodium = n.nutrition_per_pack.sodium_mg;
  const sodiumPct = sodium != null ? Math.round((sodium / SODIUM_TARGET) * 100) : null;
  const me = useMe();
  const sheetRef = useRef<HTMLDivElement>(null);
  const [compact, setCompact] = useState(false);
  const [tab, setTab] = useState('d-top');
  // Reset when another noodle opens in the same sheet.
  useEffect(() => { sheetRef.current?.scrollTo({ top: 0 }); setCompact(false); }, [n.id]);
  // Work out the bar and section once per frame, not on every scroll event.
  const scrollRaf = useRef(0);
  useEffect(() => () => cancelAnimationFrame(scrollRaf.current), []);
  const onScroll = () => {
    if (!scrollRaf.current) scrollRaf.current = requestAnimationFrame(() => { scrollRaf.current = 0; readScroll(); });
  };
  const readScroll = () => {
    const el = sheetRef.current; if (!el) return;
    setCompact(el.scrollTop > 220);
    // Highlight the section you're reading.
    const ids = ['d-prices', 'd-cook', 'd-nutri', 'd-alts'];
    let cur = 'd-top';
    for (const id of ids) { const s = el.querySelector<HTMLElement>(`#${id}`); if (s && s.offsetTop - el.scrollTop < 140) cur = id; }
    setTab(cur);
  };
  const jump = (id: string) => {
    const el = sheetRef.current, s = el?.querySelector<HTMLElement>(`#${id}`);
    if (el && s) el.scrollTo({ top: s.offsetTop - 110, behavior: 'smooth' });
  };
  const key = `r-${n.id}`;

  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet detail-sheet" ref={sheetRef} onScroll={onScroll} onClick={(e) => e.stopPropagation()}>
        <button className="close" onClick={onClose} aria-label={t('Close')}>×</button>
        <div className={`detail-bar ${compact ? 'on' : ''}`} aria-hidden={!compact}>
          <div className="db-inner">
            <div className="db-row">
              <Thumb src={photoOf[n.id]} brand={n.brand} className="db-thumb" />
              <b>{n.name}</b>
              <ScoreBadge score={n.scores.overall} size="sm" />
              <button className={`db-fav ${me.isFav(key) ? 'on' : ''}`} tabIndex={compact ? 0 : -1} onClick={() => me.toggleFav(key)} aria-label={me.isFav(key) ? t('Remove from saved') : t('Save')}>{me.isFav(key) ? '♥' : '♡'}</button>
            </div>
            <nav className="db-tabs">
              {([['d-prices', 'Prices'], ['d-cook', 'Cook'], ['d-nutri', 'Nutrition'], ['d-alts', 'Similar']] as const).map(([id, label]) => (
                <button key={id} tabIndex={compact ? 0 : -1} className={tab === id ? 'on' : ''} onClick={() => jump(id)}>{t(label)}</button>
              ))}
            </nav>
          </div>
        </div>
        <div className="detail-top">
          <Thumb src={photoOf[n.id]} brand={n.brand} name={n.name} className="detail-thumb" />
          <div>
            <span className="brand">{n.brand.replace(/\s*\(.*\)\s*/, '')}</span>
            <h2>{n.name}</h2>
            {n.name_en && tidyName(n.brand_en ?? n.brand, n.name_en) !== n.name && <small className="name-en">{(n.brand_en ?? '').replace(/\s*\(.*\)\s*/, '')} {tidyName(n.brand_en ?? n.brand, n.name_en)}</small>}
          </div>
        </div>
        <p className="meta">
          {t(n.origin)} · {n.style ? t(n.style) : ''} {t(n.format)} · {n.flavour ? t(n.flavour) : ''} · {n.net_weight_g ?? '?'} g
        </p>
        <div className="diet-row">
          <HeatMeter level={n.spice} />
          {n.spice >= 4 && <Mascot mood="spicy" size={40} className="heat-mascot" />}
          {n.vegan && <span className="diet-tag">🥦 {t('Vegan')}</span>}
          {!n.vegan && n.vegetarian && <span className="diet-tag">🌱 {t('Vegetarian')}</span>}
          {n.halal && <span className="diet-tag">☪️ {t('Halal')}</span>}
          {n.msg === false && <span className="diet-tag">🚫 {t('No added MSG')}</span>}
          {n.gluten_free && <span className="diet-tag">🌾 {t('Gluten-free')}</span>}
        </div>

        <div className="kpis">
          <div><ScoreBadge key={n.id} score={n.scores.overall} size="lg" animate /><span>{t('Overall')}</span></div>
          <div><b>{n.taste_rating != null ? `${n.taste_rating}/5` : '–'}</b><span>{n.taste_from_community ? t('Taste · {n} people', { n: n.taste_from_community }) : t('Taste')}</span></div>
          <div><b>{n.scores.unitPrice != null ? `$${n.scores.unitPrice.toFixed(2)}` : '–'}</b><span>{t('Per pack')}</span></div>
          <div><b>{n.scores.health ?? '–'}</b><span>{t('Health')}</span></div>
        </div>

        <div className="breakdown">
          {([['Taste', n.scores.taste], ['Value', n.scores.value], ['Health', n.scores.health]] as const).map(([l, v]) => (
            <div key={l} className="bk"><span>{t(l)}</span><div className="track"><div className={`fill ${l.toLowerCase()}`} style={{ ['--w' as string]: `${v ?? 0}%` }} /></div><b>{v ?? '–'}</b></div>
          ))}
        </div>

        {/* No review anywhere yet: leave taste blank (never guessed) and ask people to rate it. */}
        {n.taste_rating == null && (
          <button className="rate-first" onClick={() => setRateFirst(true)}>
            <span aria-hidden="true">⭐</span>
            <span><b>{t('Be the first to rate')}</b><small>{t('Nobody has rated how this one tastes yet.')}</small></span>
          </button>
        )}
        {rateFirst && <CheckinSheet p={pick} onClose={() => setRateFirst(false)} />}

        {/* Score, then where to buy and for how much, then the buttons. */}
        <div id="d-prices"><PriceCompare n={n} /></div>
        <ActionBar p={pick} />
        <Tip id="detail" icon="👇" after="actions">{t('Scroll down and a bar sticks to the top with tabs for prices, cooking and nutrition. Swipe down from the top to close.')}</Tip>

        {full ? <>
        {n.scores.incomplete && <p className="score-note">{t('Some data is missing for this one, so the gap counts as average (50). Treat the score as a rough guide.')}</p>}

        <details className="how-scores">
          <summary>{t('How scores work')}</summary>
          <ul>
            <li><b>{t('Taste')}</b>: {t('review score out of 5 (mostly The Ramen Rater), turned into 0-100.')}{n.rating_source && <> <a href={n.rating_source} target="_blank" rel="noreferrer">{t('Source')}</a></>}</li>
            <li><b>{t('Value')}</b>: {t('price per 100 g at the cheapest shop we found, compared with every other noodle here. Cheapest = 100.')}</li>
            <li><b>{t('Health')}</b>: {t('based on salt, saturated fat, sugar and energy per 100 g, with a small bonus for protein. Salt counts most.')}</li>
            <li><b>{t('Overall')}</b>: {t('a weighted mix of the three. Change the weights with Balanced, Tastiest or Cheapest on the Noodles tab.')}</li>
          </ul>
        </details>

        <CommunityRating k={`r-${n.id}`} />

        <div id="d-cook"><CookCard n={n} /></div>

        <BowlGallery k={`r-${n.id}`} />

        {altList.length > 0 && onOpen && (
          <section className="alts" id="d-alts">
            <h4>{(n.scores.overall ?? 0) < 62 ? t('Try instead') : t('Similar, but better')}</h4>
            <ul>
              {altList.map(({ x, why }) => (
                <li key={x.id}>
                  <button onClick={() => onOpen(x)}>
                    <Thumb src={photoOf[x.id]} brand={x.brand} name={x.name} className="alt-thumb" />
                    <span className="alt-body">
                      <small>{t(why)}</small>
                      <b>{x.brand.replace(/\s*\(.*\)/, '')} {x.name.replace(/\s*\([^)]*[\u4e00-\u9fff][^)]*\)/, '')}</b>
                      <em>{x.scores.unitPrice != null ? `$${x.scores.unitPrice.toFixed(2)}` : ''}{x.scores.cheapestAt ? ` · ${x.scores.cheapestAt}` : ''}</em>
                    </span>
                    <ScoreBadge score={x.scores.overall} size="sm" />
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}

        {sodiumPct != null && (
          <div className="sodium">
            <div className="sodium-head">
              <span>{t('Sodium vs daily target')}</span><b>{sodiumPct}%</b>
            </div>
            <div className="track big">
              <div className="fill sodiumfill" style={{ width: `${Math.min(100, sodiumPct)}%` }} />
            </div>
            <small>{t('One pack = {n} mg of the {x} mg suggested daily target.', { n: sodium ?? '', x: SODIUM_TARGET })}</small>
          </div>
        )}

        <h4 id="d-nutri">{t('Nutrition')}</h4>
        {ROWS.every(([k]) => n.nutrition_per_pack[k] == null) ? (
          <p className="small">{t('We haven\'t found a nutrition label for this one yet, so it has no health score.')}</p>
        ) : (
        <table>
          <thead><tr><th /><th>{t('Per pack')}</th><th>{t('Per 100 g')}</th></tr></thead>
          <tbody>
            {ROWS.map(([k, label, unit, d]) => (
              <tr key={k}>
                <td>{label.startsWith(' ') ? '  ' : ''}{t(label.trim())}</td>
                <td>{fmt(n.nutrition_per_pack[k], d)} {unit}</td>
                <td>{fmt(per100g(n, n.nutrition_per_pack[k]), d)} {unit}</td>
              </tr>
            ))}
          </tbody>
        </table>
        )}


        <h4>{t('Sources')}</h4>
        <ul className="sources">
          {n.price_source && <li><a href={n.price_source} target="_blank" rel="noreferrer">{t('Price')}</a></li>}
          {n.nutrition_source && <li><a href={n.nutrition_source} target="_blank" rel="noreferrer">{t('Nutrition')}</a></li>}
          {n.rating_source && <li><a href={n.rating_source} target="_blank" rel="noreferrer">{t('Rating')}</a></li>}
        </ul>
        <p className="small">{t('Data confidence:')} {n.confidence}</p>
        </> : <div className="detail-rest"><SkeletonCards n={3} label={t('Loading prices')} /></div>}
      </div>
    </div>
  );
}
