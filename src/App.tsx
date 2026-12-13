import { t } from './i18n';
import PriceNote from './components/PriceNote';
import { haptic } from './haptics';
import { lazy, startTransition, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Progressive } from './components/Progressive';
import { flushSync } from 'react-dom';
import { UndoToast } from './components/Swipe';
import { useReveal, usePullToRefresh } from './motion';
import PullIndicator from './components/PullIndicator';
import UpdateBanner from './components/UpdateBanner';
import OfflineNote from './components/OfflineNote';
import { fuzzyMatch, haystack, suggest } from './search';
import { BadgeCelebration, DealAlerts, CompareTray, OfflineScans, DealsPopup } from './components/Extras';
import { SharedListSheet, loadRatings } from './components/Community';
import { loadSeen } from './seen';
import { ProfileSheet, InstallGuide } from './components/Social';
import Welcome from './components/Welcome';
import { FloatingTimer } from './components/Cook';
import raw from './data/noodles.json';
import type { Noodle, ScoredNoodle, Weights } from './types';
import { scoreAll } from './scoring';
import NoodleCard from './components/NoodleCard';
import { HEAT_LABELS, RollingHint, SkeletonCards } from './components/ui';
import DetailSheet from './components/DetailSheet';
const ScatterView = lazy(() => import('./components/ScatterView'));
const ShopsView = lazy(() => import('./components/ShopsView'));
const BestOfView = lazy(() => import('./components/BestOfView'));
const CatalogView = lazy(() => import('./components/CatalogView'));
import HomeView from './components/HomeView';
import ExploreView from './components/ExploreView';
const MeView = lazy(() => import('./components/MeView'));
const ScanSheet = lazy(() => import('./components/ScanSheet'));
import ReelsFeed from './components/ReelsFeed';
import { RecipeSheet } from './components/FlashCard';
import { CartBar } from './components/Cart';
import { Peek } from './components/Peek';
import { HeaderNood } from './components/Mascot';
import { Bell, NotifCenter, setPriceAlerts, refreshNotifs, useUnread } from './components/Notifs';
import { usePrefs, useTargets } from './notifPrefs';
import { claimPop } from './popslot';
import { priceAlerts } from './priceAlerts';
import { Tip } from './components/Tip';
import { useMe } from './me';
import { StreakPopup, recordOpen, readStreak, writeStreak, betterStreak, currentStreak, StreakChip } from './components/Streak';
import { sameStreak } from './streak';
import { products, type Pick } from './picks';
import { storeName } from './stores';
import { MOODS } from './moods';
import { weekDeals } from './deals';
import { Wordmark } from './components/Wordmark';

const baseNoodles = raw as Noodle[];

/** Weekly specials file, published next to the app and refreshed by a scheduled task. */
interface Specials {
  updated: string;
  source?: string;
  items: { id: string; store: string; price_aud: number; count: number; url?: string; note?: string }[];
}

type SortKey = 'overall' | 'taste' | 'value' | 'health' | 'price' | 'sodium';
type View = 'home' | 'explore' | 'noodles' | 'me';
type Sub = 'ranked' | 'all' | 'best' | 'chart' | 'shops';

export type Look = 'auto' | 'light' | 'dark' | 'night';

/** Ranking presets. Each one also has a look ("vibe") that layers over the country theme. */
export const VIBES: { id: string | null; label: string; emoji: string; weights: Weights; tags: string[] }[] = [
  { id: null, label: 'Balanced', emoji: '⚖️', weights: { taste: 1, value: 1, health: 1 }, tags: [] },
  { id: 'tastiest', label: 'Tastiest', emoji: '✨', weights: { taste: 1, value: 0, health: 0 }, tags: ['tastiest', 'review'] },
  { id: 'cheapest', label: 'Cheapest', emoji: '💰', weights: { taste: 0, value: 1, health: 0 }, tags: ['cheap'] },
  { id: 'healthiest', label: 'Healthiest', emoji: '🥬', weights: { taste: 0, value: 0, health: 1 }, tags: ['healthy'] },
  { id: 'broke', label: 'Broke student', emoji: '🎒', weights: { taste: 1, value: 2, health: 0 }, tags: ['broke', 'cheap', 'recipe'] },
];

const COUNTRY_THEME: Record<string, string> = {
  China: 'chinese', Taiwan: 'chinese', 'Hong Kong': 'chinese', 'South Korea': 'korean', Japan: 'japanese',
  Thailand: 'thai', Malaysia: 'thai', Singapore: 'thai', Indonesia: 'indonesian',
};

const themeName = (id: string) => { const m = MOODS.find((x) => x.id === id); return m ? `${m.emoji} ${t(m.label)}` : undefined; };

export default function App() {
  const [view, setView] = useState<View>('home');
  const [sub, setSub] = useState<Sub>('ranked');
  const [vibe, setVibe] = useState<string | null>(null);
  const appRef = useRef<HTMLDivElement>(null);
  // Deep links: /n/<noodle>, /l/<list>, /u/<person>, ?list=<id> (old links), ?specials=1 (deal alert)
  const deep = useMemo(() => {
    const m = location.pathname.match(/^\/(n|l|u)\/([\w-]+)/);
    const q = new URLSearchParams(location.search);
    return { noodle: m?.[1] === 'n' ? m[2] : null, list: m?.[1] === 'l' ? m[2] : q.get('list'), user: m?.[1] === 'u' ? m[2] : null, specials: q.get('specials') === '1' };
  }, []);
  const clearDeep = () => history.replaceState(null, '', '/');
  // Someone opened a shared link: show them that thing, no intro or install popups this visit.
  const arrivedByLink = !!(deep.noodle || deep.list || deep.user);
  const welcomeSeen = (() => { try { return !!localStorage.getItem('noodle-welcome-seen'); } catch { return true; } })();
  // Count today's visit; on the first open of the day show the streak (not over a shared link or the first-run welcome).
  const [streakPop, setStreakPop] = useState(() => { const r = recordOpen(); return r.firstToday && welcomeSeen && !arrivedByLink && claimPop('streak') ? r.s : null; });
  // Tapping a 🔥 chip anywhere shows the streak card again.
  useEffect(() => {
    const h = () => setStreakPop(currentStreak());
    window.addEventListener('noodle-show-streak', h);
    return () => window.removeEventListener('noodle-show-streak', h);
  }, []);
  // Keep the streak in the account too, so it follows you to a new phone.
  const meForStreak = useMe();
  useEffect(() => {
    const b = betterStreak(readStreak(), meForStreak.streak);
    if (!b) return;
    writeStreak(b);
    if (!sameStreak(b, meForStreak.streak)) meForStreak.setStreak(b);
    // The account knew about earlier days than this phone: show the joined count in the open popup.
    setStreakPop((p) => (p && p.last === b.last && !sameStreak(p, b) ? b : p));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [meForStreak.streak, meForStreak.user?.id]);
  // An installed app can sit open in the background overnight: count the new day when it comes back.
  useEffect(() => {
    const back = () => {
      if (document.visibilityState !== 'visible') return;
      const r = recordOpen();
      if (!r.firstToday) return;
      const b = betterStreak(r.s, meForStreak.streak) ?? r.s;
      writeStreak(b);
      if (!sameStreak(b, meForStreak.streak)) meForStreak.setStreak(b);
      if (claimPop('streak')) setStreakPop(b);
    };
    document.addEventListener('visibilitychange', back);
    return () => document.removeEventListener('visibilitychange', back);
  }, [meForStreak]);
  const [sharedList, setSharedList] = useState<string | null>(deep.list);
  const [profile, setProfile] = useState<string | null>(deep.user);
  useReveal(appRef);
  const [look, setLook] = useState<Look>(() => {
    try { return (localStorage.getItem('noodle-look') as Look) || 'auto'; } catch { return 'auto'; }
  });
  useEffect(() => {
    try { localStorage.setItem('noodle-look', look); } catch { /* private mode */ }
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const apply = () => {
      // 'night': dark from 9pm to 6am, light in the day, whatever the phone says.
      const h = new Date().getHours();
      const dark = look === 'dark' || (look === 'auto' && mq.matches) || (look === 'night' && (h >= 21 || h < 6));
      if (dark) document.documentElement.dataset.dark = ''; else delete document.documentElement.dataset.dark;
      document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#1A1411' : '#4A2C1A');
    };
    apply();
    mq.addEventListener('change', apply);
    const timer = window.setInterval(apply, 5 * 60_000);
    return () => { mq.removeEventListener('change', apply); window.clearInterval(timer); };
  }, [look]);
  const weights = VIBES.find((v) => v.id === vibe)?.weights ?? VIBES[0].weights;
  const [custom, setCustom] = useState<Weights | null>(null);
  const activeWeights = custom ?? weights;

  // Country/mood theme: set by a mood in Explore or a country in Noodles; clearing the country clears it.
  const [theme, setTheme] = useState<string | null>(null);
  const mood = theme ?? 'chinese';

  const [sort, setSort] = useState<SortKey>('overall');
  const [query, setQuery] = useState('');
  const [store, setStore] = useState('All');
  const [style, setStyle] = useState('All');
  const [country, setCountry] = useState('All');
  const [flavour, setFlavour] = useState('All');
  const [maxSpice, setMaxSpice] = useState(5);
  const [diet, setDiet] = useState<string[]>([]);
  const toggleDiet = (d: string) => setDiet((x) => (x.includes(d) ? x.filter((y) => y !== d) : [...x, d]));
  const [specialsOnly, setSpecialsOnly] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);

  const [selected, setSelected] = useState<ScoredNoodle | null>(null);
  const [scanKey, setScanKey] = useState(0);
  const [scanning, setScanning] = useState(false);
  const [scanPick, setScanPick] = useState<Pick | null>(null);

  // Paint the page: country theme + preset vibe on Explore and Noodles; Home and Me stay the yellow packet.
  useEffect(() => {
    const root = document.documentElement;
    const themed = view === 'explore' || view === 'noodles';
    const th = view === 'explore' ? mood : theme;
    if (themed && th) root.dataset.theme = th; else delete root.dataset.theme;
    if (themed && vibe) root.dataset.vibe = vibe; else delete root.dataset.vibe;
    // Browser bar (Android Chrome, older iPhone Safari) matches the header colour, not a fixed soy brown.
    const bar = document.querySelector('meta[name="theme-color"]');
    if (bar && !('dark' in root.dataset)) {
      const hero = themed && th ? getComputedStyle(root).getPropertyValue('--hero').trim() : '';
      bar.setAttribute('content', hero || '#4A2C1A');
    }
  }, [view, mood, theme, vibe, look]);

  // Tapping the tab you're already on glides back to the top, like Instagram.
  // The tab bar lights up at once; the new tab renders in the background so the tap never stalls.
  const [navView, setNavView] = useState<View>(view);
  useEffect(() => { setNavView(view); }, [view]);
  // True when the last tab switch used the browser cross-fade, so the new tab skips its own
  // slide-in. (Toggling the slide-in off with a CSS flag restarted it when the flag came off,
  // which made the screen jump for half a second after every switch.)
  const crossFaded = useRef(false);
  const go = (v: View, s?: Sub) => {
    haptic(8);
    if (v === view && (!s || s === sub)) { window.scrollTo({ top: 0, behavior: 'smooth' }); return; }
    setNavView(v);
    // Cross-fade between tabs where the browser can (Chrome, Safari 18+): the old screen fades out
    // as the new one fades in. Elsewhere the new screen just fades and slides in (.view-in).
    const vt = (document as Document & { startViewTransition?: (cb: () => void) => { finished: Promise<void> } }).startViewTransition;
    if (vt && v !== view && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      crossFaded.current = true;
      vt.call(document, () => { flushSync(() => { setView(v); if (s) setSub(s); }); window.scrollTo({ top: 0 }); });
      return;
    }
    crossFaded.current = false;
    startTransition(() => { setView(v); if (s) setSub(s); });
    window.scrollTo({ top: 0 });
  };

  const [specials, setSpecials] = useState<Specials | null>(null);
  const loadSpecials = () =>
    fetch(`/specials.json?t=${Date.now()}`, { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => { if (j && Array.isArray(j.items)) setSpecials(j); })
      .catch(() => {});
  useEffect(() => { loadSpecials(); }, []);
  // Deals and price moves on saved or listed noodles go to the bell (and a banner the first time).
  const meWatch = useMe();
  const prefs = usePrefs();
  const targets = useTargets();
  const unread = useUnread();
  const watchKey = [...meWatch.favs, ...meWatch.list].join('|');
  const pull = usePullToRefresh(async () => {
    // Fresh deals, plus a new copy of the app if one was published.
    await Promise.all([loadSpecials(), refreshNotifs(), navigator.serviceWorker?.getRegistration().then((r) => r?.update()).catch(() => {})]);
  });

  // Community data: star ratings fill a missing taste score once 5+ people have rated it,
  // and shelf prices people logged show up in every price list.
  const [community, setCommunity] = useState<Record<string, [number, number]>>({});
  const [, setSeenTick] = useState(0);
  useEffect(() => {
    loadRatings().then((r) => setCommunity(r ?? {}));
    loadSeen().then(() => setSeenTick((x) => x + 1));
  }, []);
  const withCommunity = useMemo(() => baseNoodles.map((n) => {
    const c = community[`r-${n.id}`];
    return n.taste_rating == null && c && c[1] >= 5
      ? { ...n, taste_rating: Math.round(c[0] * 10) / 10, rating_source: null, taste_from_community: c[1] }
      : n;
  }), [community]);

  // Merge this week's specials into the store prices.
  const noodles = useMemo(() => {
    if (!specials) return withCommunity;
    return withCommunity.map((n) => {
      const mine = specials.items.filter((s) => s.id === n.id && s.price_aud > 0);
      if (!mine.length) return n;
      const extra = mine.map((s) => ({
        store: storeName(s.store), price_aud: s.price_aud, count: s.count > 0 ? s.count : 1,
        url: s.url ?? null, checked: specials.updated, on_special: true,
      }));
      const stores = [...new Set([...n.stores, ...extra.map((e) => e.store)])];
      return { ...n, stores, store_prices: [...n.store_prices, ...extra] };
    });
  }, [specials, withCommunity]);
  const scored = useMemo(() => scoreAll(noodles, activeWeights), [noodles, activeWeights]);
  // One deal list for every screen: Home rail + count, Noodles Deals chip, badges, pop-up, alerts.
  const deals = useMemo(() => weekDeals(scored), [scored]);
  const specialIds = useMemo(() => new Set(deals.map((d) => d.n.id)), [deals]);
  // Deals, price moves and price targets on saved or listed noodles go to the bell (and a banner the first time).
  useEffect(() => {
    const byId = new Map(scored.map((n) => [n.id, n]));
    setPriceAlerts(priceAlerts(specials, watchKey ? watchKey.split('|') : [], {
      deals: prefs.deals, rises: prefs.rises, targets,
      cheapest: (id) => { const n = byId.get(id); return n?.scores.unitPrice != null ? { price: n.scores.unitPrice, store: n.scores.cheapestAt ?? '' } : null; },
    }));
  }, [specials, watchKey, scored, prefs.deals, prefs.rises, targets]);
  const openRanked = (id: string) => {
    const n = scored.find((x) => x.id === id);
    if (!n) return;
    // Photo flies from where you tapped into the noodle page (browsers with View Transitions).
    const src = document.querySelector<HTMLElement>(`[data-vt="${CSS.escape(id)}"]`);
    const vt = (document as unknown as { startViewTransition?: (cb: () => void) => unknown }).startViewTransition;
    if (!vt || !src || matchMedia('(prefers-reduced-motion: reduce)').matches) { setSelected(n); return; }
    src.style.viewTransitionName = 'np';
    // The page slides up as its own layer while the photo flies in (CSS: np-sheet).
    const root = document.documentElement;
    root.dataset.vtOpen = '';
    const tr = vt.call(document, () => { flushSync(() => setSelected(n)); src.style.viewTransitionName = ''; }) as { finished?: Promise<void> } | undefined;
    if (tr?.finished) tr.finished.finally(() => { delete root.dataset.vtOpen; });
    else delete root.dataset.vtOpen;
  };
  // Same function every render, so the memoised list rows don't redraw.
  const openRankedRef = useRef(openRanked);
  openRankedRef.current = openRanked;
  const [openRankedStable] = useState(() => (id: string) => openRankedRef.current(id));
  useEffect(() => {
    if (deep.noodle) openRanked(deep.noodle);
    if (deep.specials) { setView('noodles'); setSub('ranked'); setSpecialsOnly(true); }
    if (deep.noodle || deep.specials) clearDeep();
  }, []);

  const storeOptions = useMemo(() => {
    const chains = ['Coles', 'Woolworths', 'Aldi', 'IGA', 'Asian grocers'];
    const seen = new Set<string>();
    for (const n of noodles) for (const s of n.stores) seen.add(s);
    return [...chains, ...[...seen].filter((s) => !chains.some((c) => s.toLowerCase().includes(c.toLowerCase()))).sort()];
  }, [noodles]);
  // A country we don't know isn't a country to filter by; that noodle still shows under All.
  const countByCountry = useMemo(() => countBy(baseNoodles.map((n) => n.origin)).filter(([c]) => c !== 'Unknown'), []);
  const countByFlavour = useMemo(() => countBy(baseNoodles.map((n) => n.flavour ?? 'Other')), []);

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = scored.filter((n) => {
      if (q && !fuzzyMatch(haystack(n.brand, n.name, `${n.brand_en ?? ''} ${n.name_en ?? ''} ${n.origin} ${n.flavour ?? ''} ${n.style ?? ''}`), q)) return false;
      if (store !== 'All' && !n.stores.some((s) => s.toLowerCase().includes(store.toLowerCase()))) return false;
      if (style === 'cup' && n.format !== 'cup') return false;
      if (style !== 'All' && style !== 'cup' && n.style !== style) return false;
      if (country !== 'All' && n.origin !== country) return false;
      if (flavour !== 'All' && n.flavour !== flavour) return false;
      if (n.spice > maxSpice) return false;
      for (const d of diet) {
        if (d === 'veg' && n.vegetarian !== true && n.vegan !== true) return false;
        if (d === 'vegan' && n.vegan !== true) return false;
        if (d === 'halal' && n.halal !== true) return false;
        if (d === 'nomsg' && n.msg !== false) return false;
        if (d === 'gf' && n.gluten_free !== true) return false;
      }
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
    return list.sort((a, b) => (key(b) ?? -Infinity) - (key(a) ?? -Infinity));
  }, [scored, query, store, style, country, flavour, maxSpice, diet, specialsOnly, specialIds, sort]);

  const activeFilters = [store !== 'All', style !== 'All', flavour !== 'All', maxSpice < 5, diet.length > 0, sort !== 'overall', !!custom].filter(Boolean).length;
  const pickCountry = (c: string) => { setCountry(c); setTheme(c === 'All' ? null : COUNTRY_THEME[c] ?? null); };
  const pickVibe = (id: string | null) => { setVibe(id); setCustom(null); setSort('overall'); };

  // Reels for whatever the person has picked: country theme + preset vibe.
  const reelTags = useMemo(() => {
    const th = view === 'explore' ? mood : theme;
    const themeTags = MOODS.find((m) => m.id === th)?.tags ?? [];
    const vibeTags = VIBES.find((v) => v.id === vibe)?.tags ?? [];
    return [...themeTags, ...vibeTags];
  }, [view, mood, theme, vibe]);

  const vibeBar = (
    <div className="vibes" role="radiogroup" aria-label={t('Rank by')}>
      {VIBES.map((v) => (
        <button key={v.label} role="radio" aria-checked={vibe === v.id && !custom} className={`vibe ${vibe === v.id && !custom ? 'on' : ''}`} onClick={() => pickVibe(v.id)}>
          <span>{v.emoji}</span>{t(v.label)}
        </button>
      ))}
    </div>
  );

  return (
    <div className="app" ref={appRef}>
      {view === 'home' ? (
        <header className="hero home-hero">
          <div className="hero-corner"><StreakChip /><Bell /><HeaderNood say={t} /></div>
          <div className="hero-inner">
            <h1 className="wm-h1"><Wordmark /></h1>
            <p className="sub">{t('{n} ranked · {x} on Aussie shelves', { n: baseNoodles.length, x: products.length })}</p>
          </div>
          <button className="hero-search" onClick={() => go('explore')}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
            <RollingHint lead={t('Search')} />
          </button>
        </header>
      ) : null}
      {(
        // Once the header scrolls away, a slim bar with the search slides in at the top (every tab).
        <MiniBar view={view} go={go} />
      )}
      {view !== 'home' && (
        <header className="hero slim">
          <span className="slim-brand"><HeaderNood say={t} size={38} className="small" /><button className="slim-logo" onClick={() => go('home')}><Wordmark /></button><StreakChip className="sm" /><Bell className="sm" /></span>
          {/* Explore shows the picked mood in its own chip row, so the pill only shows on Noodles (with its clear button). */}
          {view === 'noodles' && theme && (
            <span className="theme-pill">
              {themeName(theme)}
              <button aria-label={t('Clear country theme')} onClick={() => pickCountry('All')}>×</button>
            </span>
          )}
        </header>
      )}

      <UpdateBanner />
      <OfflineNote />
      <PullIndicator {...pull} />
      <main key={view === 'noodles' ? `noodles-${sub}` : view} className={crossFaded.current ? undefined : 'view-in'}>
        <Suspense fallback={<div className="pad"><SkeletonCards n={5} /></div>}>
        {view === 'home' && (
          <HomeView scored={scored} specials={specials} deals={deals} onSeeDeals={() => { go('noodles'); setSub('ranked'); setSpecialsOnly(true); }} onMood={(id) => { setTheme(id); go('explore'); }} onOpenRanked={openRanked}
            onScan={() => { setScanKey((k) => k + 1); setScanning(true); }} onSeeAll={() => { go('noodles'); setSub('ranked'); }}
            onOpenShops={() => { go('noodles'); setSub('shops'); }} />
        )}

        {view === 'explore' && (
          <>
            <p className="view-intro">{t('Not sure what you want? Browse by mood and vibe here. For the full ranked list, use the Noodles tab.')}</p>
            <ExploreView scored={scored} mood={mood} setMood={setTheme} extraTags={VIBES.find((v) => v.id === vibe)?.tags ?? []} onOpenRanked={openRanked} controls={vibeBar} />
          </>
        )}

        {view === 'me' && <MeView scored={scored} specialIds={specialIds} onOpenRanked={openRanked} look={look} setLook={setLook} onBrowse={() => go('explore')} />}

        {view === 'noodles' && (
          <>
            <p className="view-intro">{t('Every noodle, ranked. Sort, filter, compare prices and shops.')}</p>
            <div className="subtabs">
              {([['ranked', t('Ranked')], ['all', t('All {n}', { n: products.length })], ['best', t('Best of')], ['chart', t('Chart')], ['shops', t('Shops')]] as const).map(([s, label]) => (
                <button key={s} className={sub === s ? 'on' : ''} onClick={() => setSub(s)}>{label}</button>
              ))}
            </div>

            {(sub === 'ranked' || sub === 'best' || sub === 'chart') && (
              <section className="controls">
                {/* Rank by only changes the Ranked list; Best of and Chart sort themselves. */}
                {sub === 'ranked' && vibeBar}
                <div className="chipscroll countries">
                  {specialIds.size > 0 && (
                    <button className={`chip sm deal ${specialsOnly ? 'on' : ''}`} onClick={() => setSpecialsOnly(!specialsOnly)}>🏷 {t('Deals {n}', { n: specialIds.size })}</button>
                  )}
                  <button className={`chip sm ${country === 'All' ? 'on' : ''}`} onClick={() => pickCountry('All')}>{t('All countries')}</button>
                  {countByCountry.map(([c, k]) => (
                    <button key={c} className={`chip sm ${country === c ? 'on' : ''}`} onClick={() => pickCountry(c)}>{t(c)} {k}</button>
                  ))}
                </div>
                {specialsOnly && <PriceNote dates={deals.map((d) => d.row.checked)} />}
                <div className="search-row">
                  <input className="search" type="search" placeholder={t('Search brand or flavour')} value={query} onChange={(e) => setQuery(e.target.value)} />
                  <button className={`filters-btn ${activeFilters ? 'on' : ''}`} onClick={() => setFiltersOpen(true)}>
                    {t('Filters')}{activeFilters ? ` (${activeFilters})` : ''}
                  </button>
                </div>
              </section>
            )}

            {sub === 'ranked' && (
              <>
                <p className="list-meta">{t(shown.length === 1 ? '{n} noodle · ranked by {x}' : '{n} noodles · ranked by {x}', { n: shown.length, x: custom ? t('your mix') : t(VIBES.find((v) => v.id === vibe)?.label ?? 'Balanced').toLowerCase() })}{country !== 'All' ? ` · ${t(country)}` : ''}</p>
                <Tip id="peek" icon="👆">{t('Press and hold any noodle for a quick look: save it, add it to your list or log it without opening the page.')}</Tip>
                <ol className="list">
                  <Progressive items={shown}>{(n, i) => (
                    <NoodleCard key={n.id} n={n} rank={i + 1} sort={sort} special={specialIds.has(n.id)} onOpen={openRankedStable} />
                  )}</Progressive>
                  {shown.length === 0 && (() => {
                    const vocab = [...new Set(baseNoodles.flatMap((n) => [n.brand.replace(/\s*\(.*\)/, ''), ...n.name.split(/\s+/)]).filter((w) => w.length > 3))];
                    const hint = query.trim() ? suggest(query, vocab) : null;
                    return (
                      <p className="empty">
                        {hint ? <>{t('Did you mean')} <button className="linkish" onClick={() => setQuery(hint)}>{hint}</button>?</> : t('No noodles match. Clear a filter or pick another country.')}
                      </p>
                    );
                  })()}
                </ol>
                <div className="pad"><ReelsFeed tags={reelTags} title={t('Related reels & posts')} /></div>
              </>
            )}
            {sub === 'all' && <CatalogView onOpenRanked={openRanked} />}
            {sub === 'best' && <BestOfView data={shown} onPick={setSelected} />}
            {sub === 'chart' && <ScatterView data={shown} onPick={setSelected} />}
            {sub === 'shops' && <Suspense fallback={<div className="pad"><SkeletonCards n={1} kind="block" label={t('Loading map…')} /><SkeletonCards n={3} /></div>}><ShopsView /></Suspense>}
          </>
        )}
              </Suspense>
      </main>

      <footer>{t('Prices change with specials. Taste ratings mostly from The Ramen Rater. Tap a noodle for sources.')}</footer>

      {sharedList && <SharedListSheet id={sharedList} onClose={() => { setSharedList(null); clearDeep(); }} />}
      <NotifCenter onOpenRanked={openRanked} />
      {profile && <ProfileSheet id={profile} onOpenRanked={(id) => { setProfile(null); openRanked(id); }} onClose={() => { setProfile(null); clearDeep(); }} />}
      {(arrivedByLink || welcomeSeen) && <InstallGuide fromLink={arrivedByLink} />}
      <FloatingTimer />
      {streakPop && (
        <StreakPopup s={streakPop} onClose={() => setStreakPop(null)}
          onPlay={() => { go('home'); window.setTimeout(() => window.dispatchEvent(new CustomEvent('noodle-open-daily', { detail: 'dle' })), 60); }} />
      )}
      {!arrivedByLink && welcomeSeen && view === 'home' && !streakPop && (
        <DealsPopup specials={specials} deals={deals} onOpenRanked={openRanked}
          onSeeAll={() => { go('noodles'); setSub('ranked'); setSpecialsOnly(true); }} />
      )}
      <OfflineScans scored={scored} onOpen={(p) => (p.rankedId ? openRanked(p.rankedId) : setScanPick(p))} />
      {!arrivedByLink && <Welcome />}
      <CompareTray scored={scored} onOpenRanked={openRanked} />
      <CartBar scored={scored} onOpenRanked={openRanked} />
      <UndoToast />
      <Peek scored={scored} onOpenRanked={openRanked} onOpenPick={setScanPick} />
      <BadgeCelebration scored={scored} />
      <DealAlerts specialIds={specialIds} updated={specials?.updated ?? null} />

      <nav className="bottom-nav" aria-label={t('Main')}>
        <button className={navView === 'home' ? 'on' : ''} onClick={() => go('home')}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 11.5 12 4l9 7.5" /><path d="M5.5 10v9.5h13V10" /></svg>{t('Home')}</button>
        <button className={navView === 'explore' ? 'on' : ''} onClick={() => go('explore')}><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.5" /><path d="m15.5 8.5-2 5-5 2 2-5z" /></svg>{t('Explore')}</button>
        <button className="scan" onClick={() => { setScanKey((k) => k + 1); setScanning(true); }} aria-label={t('Scan a noodle barcode')}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8V5.5A1.5 1.5 0 0 1 5.5 4H8M16 4h2.5A1.5 1.5 0 0 1 20 5.5V8M20 16v2.5a1.5 1.5 0 0 1-1.5 1.5H16M8 20H5.5A1.5 1.5 0 0 1 4 18.5V16" /><path d="M7 9v6M10 9v6M13 9v6M16.5 9v6" /></svg>{t('Scan')}</button>
        <button className={navView === 'noodles' ? 'on' : ''} onClick={() => go('noodles')}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3.5 11h17a8.5 8.5 0 0 1-17 0Z" /><path d="M8 11V4M11 11V3M14 11V5" /><path d="M9 20h6" /></svg>{t('Noodles')}</button>
        <button className={navView === 'me' ? 'on' : ''} onClick={() => go('me')} aria-label={unread ? `${t('Me')}, ${t('{n} new', { n: unread })}` : undefined}><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8.5" r="3.8" /><path d="M4.5 20a7.5 7.5 0 0 1 15 0" /></svg>{t('Me')}{unread > 0 && <i className="nav-dot" aria-hidden="true">{unread > 9 ? '9+' : unread}</i>}</button>
      </nav>

      {filtersOpen && (
        <div className="sheet-backdrop" onClick={() => setFiltersOpen(false)}>
          <div className="sheet filters-sheet" onClick={(e) => e.stopPropagation()}>
            <button className="close" onClick={() => setFiltersOpen(false)} aria-label={t('Close')}>×</button>
            <h2>{t('Filters')}</h2>
            <h4>{t('Style')}</h4>
            <div className="chip-wrap">
              {[['All', 'Any'], ['soup', '🍜 Soup'], ['dry', '🥢 Dry'], ['stir-fry', '🔥 Stir-fry'], ['cup', '🥤 Cup'], ['snack', '🍿 Snack']].map(([v, l]) => (
                <button key={v} className={`chip sm ${style === v ? 'on' : ''}`} onClick={() => setStyle(v)}>{t(l)}</button>
              ))}
            </div>
            <h4>{t('Flavour')}</h4>
            <div className="chip-wrap">
              {[['All', 0] as [string, number], ...countByFlavour].map(([f]) => (
                <button key={f} className={`chip sm ${flavour === f ? 'on' : ''}`} onClick={() => setFlavour(f)}>{f === 'All' ? t('Any') : t(f)}</button>
              ))}
            </div>
            <h4>{t('How hot can you handle?')}</h4>
            <div className="heat-pick" role="radiogroup">
              {HEAT_LABELS.map((l, v) => (
                <button key={v} role="radio" aria-checked={maxSpice === v} className={`heat-step h${v} ${v <= maxSpice ? 'lit' : ''}`} onClick={() => setMaxSpice(v)}>
                  <span>{v === 0 ? '🙂' : '🌶'.repeat(Math.min(v, 3))}{v > 3 ? '+' : ''}</span><small>{t(l)}</small>
                </button>
              ))}
            </div>
            <small className="acct-hint">{maxSpice === 5 ? t('Showing every heat level') : t('Up to {x}', { x: t(HEAT_LABELS[maxSpice]).toLowerCase() })}</small>
            <h4>{t('Diet')}</h4>
            <div className="chip-wrap">
              {([['veg', '🌱 Vegetarian'], ['vegan', '🥦 Vegan'], ['halal', '☪️ Halal'], ['nomsg', '🚫 No added MSG'], ['gf', '🌾 Gluten-free']] as const).map(([k, l]) => (
                <button key={k} className={`chip sm ${diet.includes(k) ? 'on' : ''}`} onClick={() => toggleDiet(k)}>{t(l)}</button>
              ))}
            </div>
            <small className="acct-hint">{t('Only noodles we could confirm. Always check the pack if it matters for you.')}</small>
            <h4>{t('Store')}</h4>
            <select className="sheet-select" value={store} onChange={(e) => setStore(e.target.value)}>
              <option value="All">{t('Any store')}</option>
              {storeOptions.map((s) => <option key={s} value={s}>{s === 'Asian grocers' ? t('Asian grocers') : s}</option>)}
            </select>
            <h4>{t('Sort by')}</h4>
            <select className="sheet-select" value={sort} onChange={(e) => setSort(e.target.value as SortKey)}>
              <option value="overall">{t('Overall score')}</option>
              <option value="taste">{t('Taste')}</option>
              <option value="value">{t('Value ($/100g)')}</option>
              <option value="health">{t('Health')}</option>
              <option value="price">{t('Cheapest pack')}</option>
              <option value="sodium">{t('Lowest sodium')}</option>
            </select>
            <h4>{t('Your own mix')}</h4>
            {(['taste', 'value', 'health'] as const).map((k) => (
              <label key={k} className="slider">
                <span>{t(k === 'taste' ? 'Taste' : k === 'value' ? 'Value' : 'Health')}</span>
                <input type="range" min={0} max={3} step={1} value={activeWeights[k]}
                  onChange={(e) => setCustom({ ...activeWeights, [k]: Number(e.target.value) })} />
                <b>{activeWeights[k]}×</b>
              </label>
            ))}
            <div className="sheet-actions">
              <button className="chip" onClick={() => { setStore('All'); setStyle('All'); setFlavour('All'); setMaxSpice(5); setDiet([]); setSort('overall'); setCustom(null); }}>{t('Clear filters')}</button>
              <button className="fc-btn" onClick={() => setFiltersOpen(false)}>{t('Show {n} noodles', { n: shown.length })}</button>
            </div>
          </div>
        </div>
      )}

      {scanning && (
        <Suspense fallback={null}><ScanSheet key={scanKey} scored={scored} onClose={() => setScanning(false)}
          onOpen={(p) => { setScanning(false); setScanPick(p); }} onRescan={() => setScanKey((k) => k + 1)} /></Suspense>
      )}
      {scanPick && <RecipeSheet p={scanPick} onClose={() => setScanPick(null)} onOpenRanked={openRanked} />}
      {selected && <DetailSheet key={selected.id} n={selected} all={scored} onOpen={setSelected} onClose={() => setSelected(null)} />}
    </div>
  );
}

/** [value, count] pairs, most common first. */
function countBy(xs: string[]): [string, number][] {
  const m = new Map<string, number>();
  for (const x of xs) m.set(x, (m.get(x) ?? 0) + 1);
  return [...m.entries()].sort((a, b) => b[1] - a[1]);
}

/** The slim bar that slides in once the header scrolls away. It keeps its own scroll state,
 *  so scrolling past the header doesn't re-render the whole app. */
function MiniBar({ view, go }: { view: string; go: (v: View) => void }) {
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > (view === 'home' ? 170 : 80));
    window.addEventListener('scroll', on, { passive: true }); on();
    return () => window.removeEventListener('scroll', on);
  }, [view]);
  return (
  <div className={`mini-bar ${scrolled ? 'on' : ''}`} aria-hidden={!scrolled}>
    <span className="slim-brand"><HeaderNood say={t} size={34} className="small" /><button className="slim-logo" tabIndex={scrolled ? 0 : -1} onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}><Wordmark /></button><StreakChip className="sm" /><Bell className="sm" /></span>
    {view !== 'home' && <span className="mini-tab">{t({ explore: 'Explore', noodles: 'Noodles', me: 'Me' }[view as 'explore' | 'noodles' | 'me'] ?? '')}</span>}
    <button className="mini-search" tabIndex={scrolled ? 0 : -1} aria-label={t('Search')} onClick={() => {
      // On tabs with their own search box, jump up to it; elsewhere open Explore's search.
      const box = view === 'explore' || view === 'noodles' ? document.querySelector<HTMLInputElement>('main input[type="search"], main input.search, main .search input, main input') : null;
      if (box) { window.scrollTo({ top: 0, behavior: 'smooth' }); window.setTimeout(() => box.focus(), 350); } else go('explore');
    }}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
      <span>{t('Search')}</span>
    </button>
  </div>
  );
}
