import { useEffect, useMemo, useRef, useState } from 'react';
import { GameIcon, TodayIcon, type TodayIconName } from './GameIcons';
import { createPortal } from 'react-dom';
import { haptic } from '../haptics';
import { t, rt } from '../i18n';
import { useMe } from '../me';
import { dayId, dayNumber, dailyPick, addDays } from '../daily';
import { priceBoard } from '../prices';
import { recipeFor } from '../recipes';
import type { ScoredNoodle } from '../types';
import { Thumb, ScoreBadge, HEAT_LABELS, SkeletonCards } from './ui';
import { Mascot } from './Mascot';
import { useFitRail, RailBar } from './RailBar';
import { play } from '../sound';
import { enablePush, disablePush } from '../push';
import photosData from '../data/photos.json';
import feed from '../data/feed.json';

/** "Friday 11 Dec 2026": the app's own day (Sydney), so it always matches the streak, with the year. */
function todayLabel() {
  const [y, m, d] = dayId().split('-').map(Number);
  const l = (typeof document !== 'undefined' && document.documentElement.lang) || 'en-AU';
  try { return new Date(y, m - 1, d, 12).toLocaleDateString(l === 'en' ? 'en-AU' : l, { weekday: 'long', day: 'numeric', month: 'short', year: 'numeric' }); }
  catch { return `${d}/${m}/${y}`; }
}

const photoOf = photosData as Record<string, string>;
const clean = (s: string) => s.replace(/\s*\([^)]*[一-鿿][^)]*\)/, '');
const cleanBrand = (s: string) => s.replace(/\s*\(.*\)/, '');
const read = <T,>(k: string, d: T): T => { try { return { ...d, ...JSON.parse(localStorage.getItem(k) ?? '{}') }; } catch { return d; } };
const write = (k: string, v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* full */ } };
const money = (n: number) => `$${n.toFixed(2)}`;

function Sheet({ onClose, children, label }: { onClose: () => void; children: React.ReactNode; label: string }) {
  // Rendered on the page itself, not inside the Today row, so it floats over everything.
  return createPortal(
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet daily-sheet" role="dialog" aria-label={label} onClick={(e) => e.stopPropagation()}>
        <button className="close" onClick={onClose} aria-label={t('Close')}>×</button>
        {children}
      </div>
    </div>,
    document.body,
  );
}

async function shareText(text: string) {
  if (navigator.share) { try { await navigator.share({ text }); return; } catch { return; } }
  await navigator.clipboard?.writeText(text);
  alert(t('Copied. Paste it anywhere.'));
}

/* ======================= Noodle-dle: guess today's noodle ======================= */
interface DleState { day: string; guesses: string[] }
interface DleStats { played: number; won: number; streak: number; best: number; last: string | null }
const DLE = 'noodle-dle-v1', DLE_STATS = 'noodle-dle-stats-v1', MAX = 6;

function priceBand(n: ScoredNoodle) {
  const p = n.scores.unitPrice;
  if (p == null) return t('price unknown');
  if (p < 1) return t('under $1 a pack');
  if (p < 2) return t('$1–2 a pack');
  if (p < 3) return t('$2–3 a pack');
  return t('over $3 a pack');
}

function useDle(scored: ScoredNoodle[]) {
  const day = dayId();
  const pool = useMemo(() => scored.filter((n) => photoOf[n.id] && n.taste_rating != null), [scored]);
  const answer = useMemo(() => dailyPick(day, 'dle', pool, 1)[0], [day, pool]);
  const [st, setSt] = useState<DleState>(() => { const s = read<DleState>(DLE, { day, guesses: [] }); return s.day === day ? s : { day, guesses: [] }; });
  const [stats, setStats] = useState<DleStats>(() => read<DleStats>(DLE_STATS, { played: 0, won: 0, streak: 0, best: 0, last: null }));
  const won = !!answer && st.guesses.includes(answer.id);
  const done = won || st.guesses.length >= MAX;
  const guess = (id: string) => {
    if (done || st.guesses.includes(id)) return;
    const next = { day, guesses: [...st.guesses, id] };
    setSt(next); write(DLE, next);
    const nowWon = id === answer?.id, nowDone = nowWon || next.guesses.length >= MAX;
    if (nowDone) {
      const yesterday = addDays(day, -1);
      const streak = nowWon ? (stats.last === yesterday ? stats.streak + 1 : 1) : 0;
      const s2 = { played: stats.played + 1, won: stats.won + (nowWon ? 1 : 0), streak, best: Math.max(stats.best, streak), last: nowWon ? day : stats.last };
      setStats(s2); write(DLE_STATS, s2);
      haptic(nowWon ? [20, 60, 20, 60, 40] : 30);
    }
  };
  return { day, answer, pool, st, stats, won, done, guess };
}

/** A burst of falling confetti over the whole screen, then gone. */
export function Confetti() {
  const colours = ['#C8401E', '#F2B33D', '#4A2C1A', '#3F7A2A', '#E86A10', '#fff'];
  return (
    <div className="confetti-layer" aria-hidden="true">
      {Array.from({ length: 40 }, (_, i) => (
        <i key={i} style={{ left: `${(i * 37) % 100}%`, background: colours[i % colours.length], animationDuration: `${1.4 + ((i * 13) % 10) / 10}s`, animationDelay: `${(i % 8) * 0.04}s` }} />
      ))}
    </div>
  );
}

/** Win moment: a bowl pops up in the middle and broth splashes out of it. `big` adds confetti. */
export function BowlSplash({ big = false }: { big?: boolean }) {
  const drops = ['#F2B33D', '#C8401E', '#E8A23A', '#4A2C1A', '#F2B33D', '#C8401E'];
  const count = big ? 16 : 11;
  return createPortal(
    <div className={`splash ${big ? 'big' : ''}`} aria-hidden="true">
      {big && <Confetti />}
      <div className="splash-bowl">
        <svg viewBox="0 0 64 56">
          <path className="sb-broth" d="M7 26h50c0 14-11 25-25 25S7 40 7 26z" />
          <path className="sb-noodles" d="M13 30c4 4 7-4 11 0s7-4 11 0 7-4 11 0 6-4 9 0" />
          <path className="sb-rim" d="M7 26h50c0 14-11 25-25 25S7 40 7 26z" />
        </svg>
        {Array.from({ length: count }, (_, i) => (
          <i key={i} style={{ ['--a' as string]: `${-160 + (i * 140) / (count - 1)}deg`, ['--d' as string]: `${48 + ((i * 29) % 5) * 12}px`, background: drops[i % drops.length], animationDelay: `${(i % 3) * 25}ms` }} />
        ))}
      </div>
    </div>,
    document.body,
  );
}

function NoodleDle({ scored, onOpenRanked }: { scored: ScoredNoodle[]; onOpenRanked: (id: string) => void }) {
  const g = useDle(scored);
  const [q, setQ] = useState('');
  const [party, setParty] = useState(false);
  const guessAndCheer = (id: string) => {
    g.guess(id);
    if (id === g.answer?.id) { play('win'); setParty(true); window.setTimeout(() => setParty(false), 2600); } else play('nope');
  };
  const a = g.answer;
  if (!a) return <SkeletonCards n={1} kind="block" />;
  const byId = new Map(scored.map((n) => [n.id, n]));
  const clues = [
    `🌏 ${t(a.origin)}`,
    `📦 ${t(a.format)}${a.style ? ` · ${t(a.style)}` : ''}`,
    `🌶 ${t(HEAT_LABELS[Math.min(5, a.spice)])}`,
    `💸 ${priceBand(a)}`,
    `👅 ${a.flavour ? t(a.flavour) : '?'}`,
    `🔤 ${t('Brand starts with {x}', { x: (a.brand_en ?? a.brand).charAt(0) })}`,
  ];
  const shown = g.done ? clues.length : Math.min(clues.length, g.st.guesses.length + 1);
  const blur = g.done ? 0 : Math.max(4, 26 - g.st.guesses.length * 5);
  const ql = q.trim().toLowerCase();
  const sugg = ql.length < 2 ? [] : scored.filter((n) => `${n.brand} ${n.name} ${n.brand_en ?? ''} ${n.name_en ?? ''}`.toLowerCase().includes(ql) && !g.st.guesses.includes(n.id)).slice(0, 6);
  const mark = (id: string) => (id === a.id ? '🟩' : byId.get(id)?.origin === a.origin ? '🟨' : '⬛');
  const share = () => shareText(`Noodle-dle #${dayNumber(g.day)} ${g.won ? g.st.guesses.length : 'X'}/${MAX}\n${g.st.guesses.map(mark).join('')}\n${location.origin}`);
  return (
    <>
      <h2 className="game-head"><GameIcon game="dle" /> Noodle-dle <small className="dle-num">#{dayNumber(g.day)}</small></h2>
      <p className="small">{t('Guess today\'s noodle in 6 tries. Each wrong guess unlocks a clue and un-blurs the pack.')}</p>
      {party && <BowlSplash big />}
      <div className={`dle-photo ${g.done ? 'reveal' : ''}`}><img src={photoOf[a.id]} alt="" style={{ filter: `blur(${blur}px)` }} /></div>
      <ul className="dle-clues">{clues.slice(0, shown).map((c) => <li key={c}>{c}</li>)}</ul>
      {g.st.guesses.length > 0 && (
        <ul className="dle-guesses">
          {g.st.guesses.map((id) => {
            const n = byId.get(id);
            if (!n) return null;
            const ap = a.scores.unitPrice ?? 0, np = n.scores.unitPrice ?? 0;
            return (
              <li key={id} className={id === a.id ? 'right' : ''}>
                <span>{mark(id)}</span><b>{cleanBrand(n.brand)} {clean(n.name)}</b>
                {id !== a.id && <small>{n.origin === a.origin ? t('same country') : t('other country')} · {t('heat')} {n.spice === a.spice ? '=' : n.spice < a.spice ? '↑' : '↓'} · {t('price')} {Math.abs(np - ap) < 0.15 ? '≈' : np < ap ? '↑' : '↓'}</small>}
              </li>
            );
          })}
        </ul>
      )}
      {!g.done ? (
        <div className="dle-input">
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('Type a noodle or brand…')} aria-label={t('Your guess')} />
          {sugg.length > 0 && (
            <ul className="dle-sugg">{sugg.map((n) => (
              <li key={n.id}><button onClick={() => { guessAndCheer(n.id); setQ(''); }}>{cleanBrand(n.brand)} <b>{clean(n.name)}</b></button></li>
            ))}</ul>
          )}
          <small className="acct-hint">{t('{n} of {m} guesses left', { n: MAX - g.st.guesses.length, m: MAX })}</small>
        </div>
      ) : (
        <div className={`dle-result ${g.won ? 'won' : ''}`}>
          <Mascot mood={g.won ? 'party' : 'confused'} size={76} />
          <b>{g.won ? `🎉 ${t('Got it in {n}!', { n: g.st.guesses.length })}` : `😵 ${t('It was {x}', { x: `${cleanBrand(a.brand)} ${clean(a.name)}` })}`}</b>
          <small>{t('Streak {n} · Best {m} · Won {w} of {p}', { n: g.stats.streak, m: g.stats.best, w: g.stats.won, p: g.stats.played })}</small>
          <div className="chip-wrap">
            <button className="fc-btn" onClick={share}>↗ {t('Share result')}</button>
            <button className="chip sm" onClick={() => onOpenRanked(a.id)}>{t('See this noodle')}</button>
          </div>
          <small>{t('New noodle tomorrow.')}</small>
        </div>
      )}
    </>
  );
}

/* ======================= Daily face-off ======================= */
function deviceId() {
  try {
    let d = localStorage.getItem('noodle-device');
    if (!d) { d = [...crypto.getRandomValues(new Uint8Array(12))].map((b) => b.toString(16).padStart(2, '0')).join(''); localStorage.setItem('noodle-device', d); }
    return d;
  } catch { return ''; }
}
interface Face { day: string; counts: Record<string, number>; mine: string | null; winners: { day: string; k: string; n: number }[] }

const FACE_PAIR = 'noodle-face-pair';
/** Today's two noodles, picked from photo and taste data only. Scores move with deals, your own
 *  score weights and community stars, so picking by score swapped the pair under people's fingers
 *  and gave different phones different battles. The pair is also kept for the day once shown. */
function useFacePair(day: string, scored: ScoredNoodle[]) {
  return useMemo(() => {
    const byId = new Map(scored.map((n) => [n.id, n]));
    const saved = read<{ day: string; ids: string[] }>(FACE_PAIR, { day: '', ids: [] });
    if (saved.day === day && saved.ids.length === 2 && saved.ids.every((id) => byId.has(id))) return saved.ids.map((id) => byId.get(id)!);
    const pool = day <= '2026-12-11'
      // Today's battle was already running when this changed: keep it the same.
      ? [...scored].filter((n) => photoOf[n.id]).sort((a, b) => (b.scores.overall ?? 0) - (a.scores.overall ?? 0)).slice(0, 60)
      : scored.filter((n) => photoOf[n.id] && n.taste_rating != null && !n.taste_from_community)
        .sort((a, b) => (b.taste_rating ?? 0) - (a.taste_rating ?? 0) || a.id.localeCompare(b.id)).slice(0, 60);
    const pair = dailyPick(day, 'face', pool, 2);
    if (pair.length === 2) write(FACE_PAIR, { day, ids: pair.map((n) => n.id) });
    return pair;
  }, [day, scored]);
}

function FaceOff({ scored, onOpenRanked }: { scored: ScoredNoodle[]; onOpenRanked: (id: string) => void }) {
  const day = dayId();
  const pair = useFacePair(day, scored);
  const [f, setF] = useState<Face | null>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const voted = useRef(false);
  useEffect(() => {
    let live = true;
    fetch(`/api/faceoff?device=${deviceId()}`, { credentials: 'same-origin' }).then((r) => (r.ok ? r.json() : null))
      // A vote made while this was loading is newer than this answer: keep the vote.
      .then((j: Face | null) => { if (live && j?.counts) setF((s) => (voted.current && s ? { ...j, counts: s.counts, mine: s.mine } : j)); })
      .catch(() => {});
    return () => { live = false; };
  }, []);
  const vote = async (id: string) => {
    const key = `r-${id}`;
    if (busy || f?.mine === key) return;
    haptic(12); play('pop');
    voted.current = true;
    const before = f;
    // Show the vote straight away; the server's count replaces it when it answers.
    setF((s) => {
      const base = s ?? { day, counts: {}, mine: null, winners: [] };
      const counts = { ...base.counts };
      if (base.mine) counts[base.mine] = Math.max(0, (counts[base.mine] ?? 1) - 1);
      counts[key] = (counts[key] ?? 0) + 1;
      return { ...base, counts, mine: key };
    });
    setFailed(false); setBusy(true);
    const r = await fetch('/api/faceoff', { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ key, device: deviceId() }) })
      .then((x) => (x.ok ? x.json() : null)).catch(() => null);
    setBusy(false);
    if (r?.counts) setF((s) => ({ ...(s ?? { day, winners: [] }), counts: r.counts, mine: r.mine }));
    else { setF(before); setFailed(true); }
  };
  const total = pair.reduce((s, n) => s + (f?.counts[`r-${n.id}`] ?? 0), 0);
  const byId = new Map(scored.map((n) => [n.id, n]));
  if (pair.length < 2) return <><h2 className="game-head"><GameIcon game="face" /> {t('Daily face-off')}</h2><div className="face-skel"><SkeletonCards n={2} kind="tile" /></div></>;
  const myPick = !!f?.mine && pair.some((n) => f.mine === `r-${n.id}`);
  return (
    <>
      <h2 className="game-head"><GameIcon game="face" /> {t('Daily face-off')}</h2>
      <p className="small">{t('One vote a day. Which would you rather eat right now?')}</p>
      <div className="face">
        {pair.map((n, i) => {
          const c = f?.counts[`r-${n.id}`] ?? 0, pct = total ? Math.round((c / total) * 100) : 0, mine = f?.mine === `r-${n.id}`;
          return (
            <div key={n.id} className="face-side">
              <button className={`face-card ${mine ? 'mine' : ''}`} onClick={() => vote(n.id)} aria-pressed={mine}>
                <Thumb src={photoOf[n.id]} brand={n.brand} name={n.name} className="face-img" />
                <small>{cleanBrand(n.brand)}</small>
                <b>{clean(n.name)}</b>
                {/* Always takes its space, so the cards don't jump when the result shows. */}
                <span className={`face-pct ${myPick ? 'on' : ''}`} aria-hidden={!myPick}>{pct}%</span>
              </button>
              <button className="linkish" onClick={() => onOpenRanked(n.id)}>{t('Details')}</button>
              {i === 0 && <span className="face-vs" aria-hidden="true">VS</span>}
            </div>
          );
        })}
      </div>
      <p className={`small center face-note ${myPick || failed ? 'on' : ''}`} role="status">
        {failed ? t('That vote didn\'t go through. Try again.') : total === 1 ? t('1 vote today. Change your mind any time before midnight.') : t('{n} votes today. Change your mind any time before midnight.', { n: total })}
      </p>
      {f && f.winners.length > 0 && (
        <>
          <h4>{t('This week\'s winners')}</h4>
          <ul className="face-winners">{f.winners.map((w) => {
            const n = byId.get(w.k.slice(2));
            return n ? <li key={w.day}><span>{new Date(`${w.day}T12:00:00`).toLocaleDateString(undefined, { weekday: 'short' })}</span><b>{cleanBrand(n.brand)} {clean(n.name)}</b><small>{w.n} 🗳️</small></li> : null;
          })}</ul>
        </>
      )}
    </>
  );
}

/* ======================= Higher or lower ======================= */
/** Lives outside the game so React keeps the same card (and its loaded photo) between rounds.
 *  Defined inside, every tap made a new card type: photos dropped back to grey and flashed. */
function HlCard({ n, hidden, reveal }: { n: ScoredNoodle; hidden?: boolean; reveal: null | boolean }) {
  return (
    <div className="hl-card">
      <Thumb key={n.id} src={photoOf[n.id]} brand={n.brand} name={n.name} className="face-img" />
      <small>{cleanBrand(n.brand)}</small><b>{clean(n.name)}</b>
      <span className={`hl-price ${hidden && reveal == null ? 'q' : ''} ${hidden && reveal != null ? (reveal ? 'ok' : 'bad') : ''}`}>
        {hidden && reveal == null ? '?' : money(n.scores.unitPrice!)}
      </span>
      {(!hidden || reveal != null) && <small>{t('a pack')}{n.scores.cheapestAt ? ` · ${n.scores.cheapestAt}` : ''}</small>}
    </div>
  );
}
function HigherLower({ scored }: { scored: ScoredNoodle[] }) {
  const pool = useMemo(() => scored.filter((n) => n.scores.unitPrice != null && photoOf[n.id]), [scored]);
  const rnd = () => pool[Math.floor(Math.random() * pool.length)];
  const [cur, setCur] = useState(() => rnd());
  const other = (not?: ScoredNoodle) => { let nn = rnd(); for (let i = 0; i < 8 && not && nn?.id === not.id; i++) nn = rnd(); return nn; };
  const [next, setNext] = useState(() => other(cur));
  const [score, setScore] = useState(0);
  const [reveal, setReveal] = useState<null | boolean>(null);
  const [best, setBest] = useState(() => read<{ best: number }>('noodle-hl', { best: 0 }).best);
  const [splash, setSplash] = useState<null | { big: boolean; id: number }>(null);
  if (!cur || !next) return null;
  const pick = (higher: boolean) => {
    if (reveal != null) return;
    const a = cur.scores.unitPrice!, b = next.scores.unitPrice!;
    const right = Math.abs(a - b) < 0.005 || (higher ? b > a : b < a);
    setReveal(right);
    play(right ? 'ding' : 'nope');
    if (right) {
      const s = score + 1, big = s % 5 === 0 || (s > best && best > 0 && s === best + 1);
      const id = Date.now();
      setSplash({ big, id });
      window.setTimeout(() => setSplash((x) => (x?.id === id ? null : x)), big ? 2400 : 1100);
    }
    haptic(right ? 10 : [30, 40, 30]);
    window.setTimeout(() => {
      if (right) {
        const s = score + 1; setScore(s);
        if (s > best) { setBest(s); write('noodle-hl', { best: s }); }
        setCur(next); setNext(other(next));
      } else { setScore(0); const c = rnd(); setCur(c); setNext(other(c)); }
      setReveal(null);
    }, 1300);
  };
  return (
    <>
      {splash && <BowlSplash key={splash.id} big={splash.big} />}
      <h2 className="game-head"><GameIcon game="hl" /> {t('Higher or lower')}</h2>
      <p className="small">{t('Is the next noodle dearer or cheaper per pack? Keep the streak going.')}</p>
      <div className="hl-score"><b>{score}</b><small>{t('streak')}</small><b>{best}</b><small>{t('best')}</small></div>
      <div className="hl">
        <HlCard n={cur} reveal={reveal} />
        <HlCard n={next} hidden reveal={reveal} />
      </div>
      <div className="hl-btns">
        <button className="fc-btn" disabled={reveal != null} onClick={() => pick(true)}>⬆️ {t('Higher')}</button>
        <button className="fc-btn" disabled={reveal != null} onClick={() => pick(false)}>⬇️ {t('Lower')}</button>
      </div>
      {reveal === false && <p className="small center">😬 {t('Nope! Back to zero.')}</p>}
    </>
  );
}

/* ======================= Noodle of the day ======================= */
export function useNoodleOfDay(scored: ScoredNoodle[]) {
  return useMemo(() => dailyPick(dayId(), 'notd', scored.filter((n) => (n.taste_rating ?? 0) >= 4), 1)[0], [scored]);
}

function NoodleOfDay({ scored, onOpenRanked }: { scored: ScoredNoodle[]; onOpenRanked: (id: string) => void }) {
  const me = useMe();
  const n = useNoodleOfDay(scored);
  if (!n) return null;
  const r = recipeFor(n);
  return (
    <>
      <h2 className="game-head"><TodayIcon name="notd" /> {t('Noodle of the day')}</h2>
      <button className="notd-card" onClick={() => onOpenRanked(n.id)}>
        <Thumb src={photoOf[n.id]} brand={n.brand} name={n.name} className="face-img" />
        <span><small>{cleanBrand(n.brand)}</small><b>{clean(n.name)}</b><em>{n.taste_rating}/5 · {n.scores.unitPrice != null ? `${money(n.scores.unitPrice)} ${t('a pack')}` : ''}</em></span>
        <ScoreBadge score={n.scores.overall} />
      </button>
      <h4>⏱ {rt(r.title)} · {r.minutes} min</h4>
      <p className="small">{t('You need:')} {r.adds.map((a) => rt(a)).join(', ')}</p>
      <ol className="recipe-steps">{r.steps.map((s) => <li key={s}>{rt(s)}</li>)}</ol>
      <label className="check-row">
        <input type="checkbox" checked={me.nightly} onChange={async (e) => {
          const on = e.target.checked;
          if (on) {
            const problem = await enablePush([...me.favs, ...me.list], true);
            if (problem) { alert(t(problem)); return; }
          } else if (!me.alerts) disablePush();
          me.setNightly(on);
        }} />
        🌙 {t('Send me a late-night noodle pick at 9pm')}
      </label>
    </>
  );
}

/* ======================= Flash deal of the day ======================= */
export function useFlashDeal(scored: ScoredNoodle[]) {
  const me = useMe();
  return useMemo(() => {
    let best: { n: ScoredNoodle; per: number; store: string; deal: boolean } | null = null;
    // Only feature a noodle we actually know: a real taste rating and real nutrition, not a low-confidence guess.
    const known = scored.filter((n) => n.scores.taste != null && n.scores.health != null && n.confidence !== 'low');
    for (const n of known) {
      if ((n.scores.overall ?? 0) < 55) continue;
      const row = priceBoard(n, me.prices).rows.find((r) => r.deal);
      if (row && (!best || row.perPack < best.per)) best = { n, per: row.perPack, store: row.store, deal: true };
    }
    if (best) return best;
    // No specials today: the cheapest good noodle per pack.
    for (const n of known) {
      const c = n.scores.unitPrice;
      if (c != null && (n.scores.overall ?? 0) >= 60 && (!best || c < best.per)) best = { n, per: c, store: n.scores.cheapestAt ?? '', deal: false };
    }
    return best;
  }, [scored, me.prices]);
}

/* ======================= What can I make tonight? ======================= */
const TOPPINGS: [string, string[]][] = [
  ['🥚 Egg', ['egg']], ['🧀 Cheese', ['cheese']], ['🥫 Spam / ham', ['spam', 'ham', 'luncheon']], ['🥬 Kimchi', ['kimchi']],
  ['🧅 Spring onion', ['spring onion', 'scallion', 'green onion']], ['🥛 Milk', ['milk']], ['🥄 Mayo', ['mayo']], ['🌿 Nori', ['nori', 'seaweed']],
  ['🍗 Chicken', ['chicken']], ['🥟 Dumplings', ['dumpling']], ['🥬 Bok choy', ['bok choy', 'pak choy', 'greens']], ['🌭 Sausage', ['sausage', 'frank']],
  ['🧄 Garlic', ['garlic']], ['🌶 Chilli oil', ['chilli', 'chili']], ['🍋 Lime', ['lime', 'lemon']], ['🥜 Peanut butter', ['peanut']],
];

function Tonight({ scored, onOpenRanked }: { scored: ScoredNoodle[]; onOpenRanked: (id: string) => void }) {
  const me = useMe();
  const [have, setHave] = useState<string[]>(() => read<{ have: string[] }>('noodle-fridge', { have: [] }).have);
  const toggle = (k: string) => setHave((h) => { const n = h.includes(k) ? h.filter((x) => x !== k) : [...h, k]; write('noodle-fridge', { have: n }); return n; });
  const words = TOPPINGS.filter(([k]) => have.includes(k)).flatMap(([, w]) => w);
  const ideas = useMemo(() => {
    const mineKeys = new Set([...me.favs, ...Object.keys(me.pantry ?? {}).filter((k) => (me.pantry?.[k] ?? 0) > 0), ...(me.diary ?? []).slice(0, 20).map((d) => d.key)]);
    let list = scored.filter((n) => mineKeys.has(`r-${n.id}`));
    const fromMine = list.length > 0;
    if (!fromMine) list = [...scored].sort((a, b) => (b.scores.overall ?? 0) - (a.scores.overall ?? 0)).slice(0, 40);
    const seen = new Set<string>();
    return list.map((n) => {
      const r = recipeFor(n);
      const got = r.adds.filter((a) => words.some((w) => a.toLowerCase().includes(w)));
      const need = r.adds.filter((a) => !got.includes(a));
      return { n, r, got, need, score: got.length * 2 - need.length + (me.pantry?.[`r-${n.id}`] ? 2 : 0) };
    }).sort((a, b) => b.score - a.score).filter((x) => { if (seen.has(x.r.title)) return false; seen.add(x.r.title); return true; }).slice(0, 3).map((x) => ({ ...x, fromMine }));
  }, [scored, words.join('|'), me.favs, me.pantry, me.diary]);
  return (
    <>
      <h2 className="game-head"><TodayIcon name="tonight" /> {t('What can I make tonight?')}</h2>
      <p className="small">{t('Tick what\'s in your fridge. Ideas use your saved, pantry and recent noodles first.')}</p>
      <div className="chip-wrap">{TOPPINGS.map(([k]) => <button key={k} className={`chip sm ${have.includes(k) ? 'on' : ''}`} onClick={() => toggle(k)}>{t(k)}</button>)}</div>
      <ul className="tonight">
        {ideas.map(({ n, r, got, need }) => (
          <li key={n.id}>
            <button onClick={() => onOpenRanked(n.id)}>
              <Thumb src={photoOf[n.id]} brand={n.brand} name={n.name} className="alt-thumb" />
              <span className="tp-body">
                <b>{rt(r.title)}</b>
                <small>{cleanBrand(n.brand)} {clean(n.name)} · {r.minutes} min</small>
                {got.length > 0 && <em className="have">✓ {got.map((a) => rt(a)).join(', ')}</em>}
                {need.length > 0 && <em>{t('Need:')} {need.map((a) => rt(a)).join(', ')}</em>}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}

/* ======================= The "Today" strip on Home ======================= */
type Which = 'dle' | 'face' | 'hl' | 'notd' | 'tonight';

export function TodayStrip({ scored, onOpenRanked, onOpenShops }: { scored: ScoredNoodle[]; onOpenRanked: (id: string) => void; onOpenShops: () => void }) {
  const [open, setOpen] = useState<Which | null>(null);
  // The daily streak popup can ask to open a game straight away.
  useEffect(() => {
    const h = (e: Event) => setOpen((e as CustomEvent<Which>).detail);
    window.addEventListener('noodle-open-daily', h);
    return () => window.removeEventListener('noodle-open-daily', h);
  }, []);
  const day = dayId();
  const dle = read<DleState>(DLE, { day: '', guesses: [] });
  const dleStats = read<DleStats>(DLE_STATS, { played: 0, won: 0, streak: 0, best: 0, last: null });
  const dleDone = dle.day === day && dle.guesses.length > 0 && (dleStats.last === day || dle.guesses.length >= MAX);
  const flash = useFlashDeal(scored);
  const notd = useNoodleOfDay(scored);
  const go = (id: string) => { setOpen(null); onOpenRanked(id); };
  const reel = useMemo(() => [...(feed as { url: string; published?: string; tags?: string[] }[])].sort((a, b) => (b.published ?? '').localeCompare(a.published ?? ''))[0], []);
  const cards: { k: Which | 'flash' | 'shops' | 'reel'; icon: TodayIconName; title: string; label?: string; sub: string; hot?: boolean }[] = [
    { k: 'dle', icon: 'dle', title: 'Noodle-dle', sub: dleDone ? `✓ ${t('Done · streak {n}', { n: dleStats.streak })}` : t('Guess today\'s noodle'), hot: !dleDone },
    { k: 'face', icon: 'face', title: t('Face-off'), sub: t('Vote today\'s battle') },
    // Short labels on the cards so none wraps to two lines; the sheets keep the full names.
    { k: 'hl', icon: 'hl', title: t('High or low'), label: t('Higher or lower'), sub: t('Guess the price') },
    { k: 'notd', icon: 'notd', title: t('Daily noodle'), label: t('Noodle of the day'), sub: notd ? clean(notd.name) : '' },
    ...(flash ? [{ k: 'flash' as const, icon: 'flash' as const, title: flash.deal ? t('Flash deal') : t('Best price'), sub: `${money(flash.per)} · ${clean(flash.n.name)}` }] : []),
    { k: 'tonight', icon: 'tonight', title: t('Tonight?'), sub: t('Use what\'s in the fridge') },
    { k: 'shops', icon: 'shops', title: t('Open now'), sub: t('Grocers near you') },
    ...(reel ? [{ k: 'reel' as const, icon: 'reel' as const, title: t('Newest reel'), sub: reel.tags?.slice(0, 2).map((x) => `#${x}`).join(' ') ?? '' }] : []),
  ];
  const fit = useFitRail<HTMLDivElement>(124, 10, cards.length);
  return (
    <section className="today">
      <h2 className="home-title">{t('Today')} <small>{todayLabel()}</small></h2>
      <div className="today-rail fit" ref={fit.ref}>
        {cards.map((c) => (
          <button key={c.k} className={`today-card ${c.hot ? 'hot' : ''}`} aria-label={`${c.label ?? c.title}. ${c.sub}`}
            onClick={() => (c.k === 'flash' ? onOpenRanked(flash!.n.id) : c.k === 'shops' ? onOpenShops() : c.k === 'reel' ? window.open(reel!.url, '_blank', 'noopener') : setOpen(c.k))}>
            <span className="today-icon drawn" aria-hidden="true"><TodayIcon name={c.icon} /></span>
            <b title={c.label}>{c.title}</b>
            <small>{c.sub}</small>
          </button>
        ))}
      </div>
      <RailBar bar={fit.bar} />
      {open === 'dle' && <Sheet label="Noodle-dle" onClose={() => setOpen(null)}><NoodleDle scored={scored} onOpenRanked={go} /></Sheet>}
      {open === 'face' && <Sheet label={t('Daily face-off')} onClose={() => setOpen(null)}><FaceOff scored={scored} onOpenRanked={go} /></Sheet>}
      {open === 'hl' && <Sheet label={t('Higher or lower')} onClose={() => setOpen(null)}><HigherLower scored={scored} /></Sheet>}
      {open === 'notd' && <Sheet label={t('Noodle of the day')} onClose={() => setOpen(null)}><NoodleOfDay scored={scored} onOpenRanked={go} /></Sheet>}
      {open === 'tonight' && <Sheet label={t('What can I make tonight?')} onClose={() => setOpen(null)}><Tonight scored={scored} onOpenRanked={go} /></Sheet>}
    </section>
  );
}
