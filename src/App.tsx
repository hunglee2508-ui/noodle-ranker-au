import { useEffect, useMemo, useState } from 'react';
import raw from './data/noodles.json';
import type { Noodle, ScoredNoodle, Weights } from './types';
import { scoreAll } from './scoring';
import NoodleCard from './components/NoodleCard';
import DetailSheet from './components/DetailSheet';
import ScatterView from './components/ScatterView';
import ShopsView from './components/ShopsView';
import BestOfView from './components/BestOfView';
import CatalogView from './components/CatalogView';
import HomeView from './components/HomeView';
import { products } from './picks';
import { storeName } from './stores';
import ExploreView from './components/ExploreView';
import MeView from './components/MeView';
import ScanSheet from './components/ScanSheet';
import { RecipeSheet } from './components/FlashCard';
import type { Pick } from './picks';

const baseNoodles = raw as Noodle[];

/** Weekly specials file, published next to the app and refreshed by a scheduled task. */
interface Specials {
  updated: string;
  source?: string;
  items: { id: string; store: string; price_aud: number; count: number; url?: string; note?: string }[];
}

type SortKey = 'overall' | 'taste' | 'value' | 'health' | 'price' | 'sodium';

const PRESETS: Record<string, Weights> = {
  Balanced: { taste: 1, value: 1, health: 1 },
  'Tastiest': { taste: 1, value: 0, health: 0 },
  'Cheapest': { taste: 0, value: 1, health: 0 },
  'Healthiest': { taste: 0, value: 0, health: 1 },
  'Broke student': { taste: 1, value: 2, health: 0 },
};


export default function App() {
  const [weights, setWeights] = useState<Weights>(PRESETS.Balanced);
  const [sort, setSort] = useState<SortKey>('overall');
  const [query, setQuery] = useState('');
  const [store, setStore] = useState<string>('All');
  const [style, setStyle] = useState<string>('All');
  const [country, setCountry] = useState<string>('All');
  const [flavour, setFlavour] = useState<string>('All');
  const [maxSpice, setMaxSpice] = useState(3);
  const [vegOnly, setVegOnly] = useState(false);
  const [view, setView] = useState<'home' | 'explore' | 'list' | 'all' | 'best' | 'chart' | 'shops' | 'me'>('home');
  // One theme for the whole app: set by a mood in Explore or a country in Rankings; "All" clears it.
  const [theme, setTheme] = useState<string | null>(null);
  const mood = theme ?? 'chinese';
  const setMood = (id: string) => setTheme(id);
  const [scanKey, setScanKey] = useState(0);
  const [scanning, setScanning] = useState(false);
  const [scanPick, setScanPick] = useState<Pick | null>(null);
  const rankingControls = view === 'list' || view === 'best' || view === 'chart';
  // Explore, Rankings, All, Best of and Chart wear the chosen theme; Home, Shops and Me stay the yellow packet.
  useEffect(() => {
    const themed = ['explore', 'list', 'all', 'best', 'chart'].includes(view);
    const t = view === 'explore' ? mood : theme;
    if (themed && t) document.documentElement.dataset.theme = t;
    else delete document.documentElement.dataset.theme;
  }, [view, mood, theme]);
  const [selected, setSelected] = useState<ScoredNoodle | null>(null);

  const [specials, setSpecials] = useState<Specials | null>(null);
  useEffect(() => {
    fetch('./specials.json', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => j && Array.isArray(j.items) && setSpecials(j))
      .catch(() => {});
  }, []);

  // Merge this week's specials into the store prices.
  const noodles = useMemo(() => {
    if (!specials) return baseNoodles;
    return baseNoodles.map((n) => {
      const mine = specials.items.filter((s) => s.id === n.id && s.price_aud > 0);
      if (!mine.length) return n;
      const extra = mine.map((s) => ({
        store: storeName(s.store), price_aud: s.price_aud, count: s.count > 0 ? s.count : 1,
        url: s.url ?? null, checked: specials.updated, on_special: true,
      }));
      const stores = [...new Set([...n.stores, ...extra.map((e) => e.store)])];
      return { ...n, stores, store_prices: [...n.store_prices, ...extra] };
    });
  }, [specials]);
  const specialIds = useMemo(() => new Set(specials?.items.map((s) => s.id) ?? []), [specials]);
  const [specialsOnly, setSpecialsOnly] = useState(false);

  const scored = useMemo(() => scoreAll(noodles, weights), [noodles, weights]);
  // Store filter options: big chains first, then every other store seen in the data.
  const storeOptions = useMemo(() => {
    const chains = ['Coles', 'Woolworths', 'Aldi', 'IGA', 'Asian grocers'];
    const seen = new Set<string>();
    for (const n of noodles) for (const s of n.stores) seen.add(s);
    const rest = [...seen].filter((s) => !chains.some((c) => s.toLowerCase().includes(c.toLowerCase()))).sort();
    return [...chains, ...rest];
  }, [noodles]);

  const countByCountry = useMemo(() => countBy(baseNoodles.map((n) => n.origin)), []);
  const countByFlavour = useMemo(() => countBy(baseNoodles.map((n) => n.flavour ?? 'Other')), []);

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = scored.filter((n) => {
      if (q && !`${n.brand} ${n.name} ${n.origin}`.toLowerCase().includes(q)) return false;
      if (store !== 'All' && !n.stores.some((s) => s.toLowerCase().includes(store.toLowerCase()))) return false;
      if (style === 'cup' && n.format !== 'cup') return false;
      if (style !== 'All' && style !== 'cup' && n.style !== style) return false;
      if (country !== 'All' && n.origin !== country) return false;
      if (flavour !== 'All' && n.flavour !== flavour) return false;
      if (n.spice > maxSpice) return false;
      if (vegOnly && n.vegetarian !== true) return false;
      if (specialsOnly && !specialIds.has(n.id)) return false;
      return true;
    });
    const key = (n: ScoredNoodle): number | null => {
      switch (sort) {
        case 'overall': return n.scores.overall;
        case 'taste': return n.scores.taste;
        case 'value': return n.scores.value;
        case 'health': return n.scores.health;
        case 'price': return n.scores.unitPrice == null ? null : -n.scores.unitPrice;
        case 'sodium': return n.nutrition_per_pack.sodium_mg == null ? null : -n.nutrition_per_pack.sodium_mg;
      }
    };
    // Missing values always sink to the bottom.
    return list.sort((a, b) => (key(b) ?? -Infinity) - (key(a) ?? -Infinity));
  }, [scored, query, store, style, country, flavour, maxSpice, vegOnly, specialsOnly, specialIds, sort]);

  const activePreset = Object.entries(PRESETS).find(
    ([, w]) => w.taste === weights.taste && w.value === weights.value && w.health === weights.health,
  )?.[0];

  return (
    <div className="app">
      <header className="hero">
        <div className="hero-inner">
          <p className="hero-kicker">{baseNoodles.length} ranked, {products.length} on Sydney shelves</p>
          <h1>Noodle<br />Ranker</h1>
          <p className="sub">Which instant noodle tonight?</p>
        </div>
        <svg className="squiggle" viewBox="0 0 220 200" aria-hidden="true">
          <path d="M20 20 C60 0 70 60 110 40 S150 0 180 30 S150 90 110 80 S50 70 60 120 S140 150 120 180" />
          <path d="M40 40 C80 20 90 80 130 60 S170 20 200 50 S170 110 130 100 S70 90 80 140 S160 170 140 195" />
        </svg>
      </header>

      <section className="controls">
        {rankingControls && <>
        <div className="presets">
          {Object.keys(PRESETS).map((p) => (
            <button
              key={p}
              className={`chip ${activePreset === p ? 'on' : ''}`}
              onClick={() => { setWeights(PRESETS[p]); setSort('overall'); }}
            >
              {p}
            </button>
          ))}
        </div>

        <details className="weights">
          <summary>Tune the ranking</summary>
          {(['taste', 'value', 'health'] as const).map((k) => (
            <label key={k} className="slider">
              <span>{k === 'value' ? 'Value for money' : k[0].toUpperCase() + k.slice(1)}</span>
              <input
                type="range" min={0} max={3} step={1}
                value={weights[k]}
                onChange={(e) => setWeights({ ...weights, [k]: Number(e.target.value) })}
              />
              <b>{weights[k]}×</b>
            </label>
          ))}
        </details>

        <div className="cats">
          <ChipRow label="Style" value={style} onChange={setStyle}
            options={[['All', 'All'], ['soup', '🍜 Soup'], ['dry', '🥢 Dry'], ['stir-fry', '🔥 Stir-fry'], ['cup', '🥤 Cup'], ['snack', '🍿 Snack']]} />
          <ChipRow label="Country" value={country} onChange={(c) => { setCountry(c); setTheme(c === 'All' ? null : COUNTRY_THEME[c] ?? null); }}
            options={[['All', 'All'], ...countByCountry.map(([c, k]) => [c, `${FLAGS[c] ?? ''} ${c} ${k}`.trim()] as [string, string])]} />
          <ChipRow label="Flavour" value={flavour} onChange={setFlavour}
            options={[['All', 'All'], ...countByFlavour.map(([f, k]) => [f, `${f} ${k}`] as [string, string])]} />
        </div>

        <input
          className="search"
          placeholder="Search brand, flavour, country…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />

        <div className="filters">
          <select value={sort} onChange={(e) => setSort(e.target.value as SortKey)}>
            <option value="overall">Sort: Overall score</option>
            <option value="taste">Sort: Taste</option>
            <option value="value">Sort: Value ($/100g)</option>
            <option value="health">Sort: Health</option>
            <option value="price">Sort: Cheapest pack</option>
            <option value="sodium">Sort: Lowest sodium</option>
          </select>
          <select value={store} onChange={(e) => setStore(e.target.value)}>
            <option value="All">Any store</option>
            {storeOptions.map((s) => <option key={s}>{s}</option>)}
          </select>
          <select value={maxSpice} onChange={(e) => setMaxSpice(Number(e.target.value))}>
            <option value={3}>Any spice 🌶🌶🌶</option>
            <option value={2}>Up to 🌶🌶</option>
            <option value={1}>Up to 🌶</option>
            <option value={0}>No spice</option>
          </select>
          <label className="toggle">
            <input type="checkbox" checked={vegOnly} onChange={(e) => setVegOnly(e.target.checked)} />
            Vegetarian
          </label>
        </div>

        </>}

        {specials && specials.items.length > 0 && rankingControls && (
          <button className={`specials-bar ${specialsOnly ? 'on' : ''}`} onClick={() => setSpecialsOnly(!specialsOnly)}>
            🏷 {specialIds.size} on special this week · updated {specials.updated}
            <span>{specialsOnly ? 'Show all' : 'Show only these'}</span>
          </button>
        )}

        <div className="tabs">
          {([['home', 'Home'], ['explore', 'Explore'], ['list', 'Rankings'], ['all', 'All'], ['best', 'Best of'], ['chart', 'Chart'], ['shops', 'Shops'], ['me', 'Me']] as const).map(([v, label]) => (
            <button key={v} className={view === v ? 'on' : ''} onClick={() => setView(v)}>{label}</button>
          ))}
        </div>
      </section>

      <main>
        {view === 'home' ? (
          <HomeView scored={scored} specials={specials} onMood={(id) => { setMood(id); setView('explore'); window.scrollTo({ top: 0 }); }}
            onOpenRanked={(id) => { const n = scored.find((x) => x.id === id); if (n) setSelected(n); }} />
        ) : view === 'me' ? (
          <MeView scored={scored} specialIds={specialIds}
            onOpenRanked={(id) => { const n = scored.find((x) => x.id === id); if (n) setSelected(n); }} />
        ) : view === 'explore' ? (
          <ExploreView scored={scored} mood={mood} setMood={setMood}
            onOpenRanked={(id) => { const n = scored.find((x) => x.id === id); if (n) setSelected(n); }} />
        ) : view === 'list' ? (
          <ol className="list">
            {shown.map((n, i) => (
              <NoodleCard key={n.id} n={n} rank={i + 1} sort={sort} special={specialIds.has(n.id)} onOpen={() => setSelected(n)} />
            ))}
            {shown.length === 0 && <p className="empty">No noodles match. Loosen the filters.</p>}
          </ol>
        ) : view === 'all' ? (
          <CatalogView onOpenRanked={(id) => { const n = scored.find((x) => x.id === id); if (n) setSelected(n); }} />
        ) : view === 'best' ? (
          <BestOfView data={shown} onPick={setSelected} />
        ) : view === 'chart' ? (
          <ScatterView data={shown} onPick={setSelected} />
        ) : (
          <ShopsView />
        )}
      </main>

      <footer>
        Prices are typical shelf prices at time of research and change with specials. Taste ratings mostly from
        The Ramen Rater. Tap a noodle for sources.
      </footer>

      <button className="scan-fab" onClick={() => { setScanKey((k) => k + 1); setScanning(true); }} aria-label="Scan a noodle barcode">
        <span>📷</span> Scan
      </button>
      {scanning && (
        <ScanSheet key={scanKey} scored={scored} onClose={() => setScanning(false)}
          onOpen={(p) => { setScanning(false); setScanPick(p); }} onRescan={() => setScanKey((k) => k + 1)} />
      )}
      {scanPick && <RecipeSheet p={scanPick} onClose={() => setScanPick(null)}
        onOpenRanked={(id) => { const n = scored.find((x) => x.id === id); if (n) setSelected(n); }} />}

      {selected && <DetailSheet n={selected} onClose={() => setSelected(null)} />}
    </div>
  );
}

const COUNTRY_THEME: Record<string, string> = {
  China: 'chinese', Taiwan: 'chinese', 'Hong Kong': 'chinese', 'South Korea': 'korean', Japan: 'japanese',
  Thailand: 'thai', Malaysia: 'thai', Singapore: 'thai', Indonesia: 'indonesian',
};

const FLAGS: Record<string, string> = {
  'South Korea': '🇰🇷', Indonesia: '🇮🇩', Thailand: '🇹🇭', Malaysia: '🇲🇾', Singapore: '🇸🇬',
  'Hong Kong': '🇭🇰', Japan: '🇯🇵', Taiwan: '🇹🇼', China: '🇨🇳', Australia: '🇦🇺', 'Store brand': '🛒',
};

/** [value, count] pairs, most common first. */
function countBy(xs: string[]): [string, number][] {
  const m = new Map<string, number>();
  for (const x of xs) m.set(x, (m.get(x) ?? 0) + 1);
  return [...m.entries()].sort((a, b) => b[1] - a[1]);
}

function ChipRow({ label, value, options, onChange }: {
  label: string; value: string; options: [string, string][]; onChange: (v: string) => void;
}) {
  return (
    <div className="chiprow">
      <span className="chiplabel">{label}</span>
      <div className="chipscroll">
        {options.map(([v, text]) => (
          <button key={v} className={`chip sm ${value === v ? 'on' : ''}`} onClick={() => onChange(v)}>{text}</button>
        ))}
      </div>
    </div>
  );
}
