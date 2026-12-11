import { useMemo, useState } from 'react';
import { t } from '../i18n';
import { useMe, labelFor } from '../me';
import { priceBoard } from '../prices';
import { weekId } from '../week';
import { dayId } from '../daily';
import type { ScoredNoodle } from '../types';
import { Thumb, EmptyState } from './ui';
import photosData from '../data/photos.json';

const photoOf = photosData as Record<string, string>;
const money = (n: number) => `$${n.toFixed(2)}`;
const SALT_PER_DAY = 2000; // mg sodium, the usual upper guide for adults

/** Noodle diary: weekly streak, this week's recap, and the latest entries. */
export function DiaryCard({ scored, onOpenRanked }: { scored: ScoredNoodle[]; onOpenRanked: (id: string) => void }) {
  const me = useMe();
  const diary = me.diary ?? [];
  const byKey = useMemo(() => new Map(scored.map((n) => [`r-${n.id}`, n])), [scored]);
  const [showAll, setShowAll] = useState(false);
  const thisWeek = weekId();
  const stats = useMemo(() => {
    const weeks = new Set(diary.map((d) => weekId(Date.parse(d.at))));
    // Weeks in a row with at least one noodle logged (counting back from this week, or last week if this one is empty).
    let streak = 0, w = weeks.has(thisWeek) ? Date.now() : Date.now() - 7 * 86400_000;
    while (weeks.has(weekId(w))) { streak++; w -= 7 * 86400_000; }
    const week = diary.filter((d) => weekId(Date.parse(d.at)) === thisWeek);
    let spent = 0, saved = 0, sodium = 0, priced = 0;
    for (const d of week) {
      const n = byKey.get(d.key);
      if (d.price != null) {
        spent += d.price; priced++;
        if (n) { const rows = priceBoard(n, me.prices).rows; const dear = Math.max(...rows.map((r) => r.perPack)); if (rows.length > 1 && dear > d.price) saved += dear - d.price; }
      }
      sodium += n?.nutrition_per_pack?.sodium_mg ?? 0;
    }
    return { streak, week, spent, saved, sodium, priced };
  }, [diary, byKey, me.prices, thisWeek]);
  if (!diary.length) {
    return (
      <section className="diary">
        <h2 className="home-title">🔥 {t('Noodle diary')}</h2>
        <EmptyState mood="sleepy" text={t('Tap "Ate one" on any noodle to log it. Keep a weekly streak and see what you spent.')} />
      </section>
    );
  }
  return (
    <section className="diary">
      <div className="sec-head">
        <h2 className="home-title">🔥 {t('Noodle diary')}</h2>
        <span className="streak-pill">{t('{n}-week streak', { n: stats.streak })}</span>
      </div>
      <div className="recap">
        <div><b>{stats.week.length}</b><small>{t('packs this week')}</small></div>
        <div><b>{stats.priced ? money(stats.spent) : '–'}</b><small>{t('spent')}</small></div>
        <div><b>{stats.saved > 0.05 ? money(stats.saved) : '–'}</b><small>{t('saved vs dearest shop')}</small></div>
        <div><b>{stats.sodium ? `${(stats.sodium / SALT_PER_DAY).toFixed(1)}` : '–'}</b><small>{t('days of salt')}</small></div>
      </div>
      {stats.sodium > SALT_PER_DAY * 3 && <p className="small">🧂 {t('That\'s a lot of salt this week. Try using half the soup sachet.')}</p>}
      <ul className="diary-list">
        {(showAll ? diary.slice(0, 40) : diary.slice(0, 5)).map((d) => {
          const l = labelFor(d.key);
          return (
            <li key={d.at}>
              <button onClick={() => d.key.startsWith('r-') && onOpenRanked(d.key.slice(2))}>
                <Thumb src={photoOf[d.key.slice(2)]} brand={l.brand} name={l.name} className="alt-thumb" />
                <span className="tp-body"><small>{new Date(d.at).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' })}</small><b>{l.name}</b>{d.price != null && <em>{money(d.price)}</em>}</span>
              </button>
              <button className="diary-x" onClick={() => me.unAte(d.at)} aria-label={t('Remove')}>×</button>
            </li>
          );
        })}
      </ul>
      {diary.length > 5 && !showAll && <button className="chip sm" onClick={() => setShowAll(true)}>{t('Show more')}</button>}
    </section>
  );
}

/** This week's challenges, worked out from the diary and check-ins. */
export function Challenges({ scored }: { scored: ScoredNoodle[] }) {
  const me = useMe();
  const byKey = useMemo(() => new Map(scored.map((n) => [`r-${n.id}`, n])), [scored]);
  const thisWeek = weekId();
  const month = dayId().slice(0, 7); // Sydney month, so the 1st starts at midnight, not 11am
  const c = useMemo(() => {
    const eaten = [...(me.diary ?? []).map((d) => ({ key: d.key, at: d.at })), ...me.tried.map((x) => ({ key: x.key, at: x.date }))];
    const week = eaten.filter((e) => weekId(Date.parse(e.at)) === thisWeek).map((e) => byKey.get(e.key)).filter((n): n is ScoredNoodle => !!n);
    const heats = new Set(week.map((n) => n.spice).filter((h) => h >= 1));
    const countries = new Set(week.map((n) => n.origin));
    const firstSeen = new Map<string, string>();
    for (const e of [...eaten].sort((a, b) => a.at.localeCompare(b.at))) if (!firstSeen.has(e.key)) firstSeen.set(e.key, e.at);
    const newThisMonth = [...firstSeen.values()].filter((at) => { const ms = Date.parse(at); return (Number.isNaN(ms) ? at : dayId(ms)).startsWith(month); }).length;
    return [
      { icon: '🌶️', title: t('Spice ladder'), text: t('Eat a noodle at every heat level, 1 to 5, this week'), have: heats.size, need: 5 },
      { icon: '🌏', title: t('Around the world'), text: t('Noodles from 3 different countries this week'), have: countries.size, need: 3 },
      { icon: '🆕', title: t('Explorer'), text: t('Try 5 noodles you\'ve never had, this month'), have: newThisMonth, need: 5 },
    ];
  }, [me.diary, me.tried, byKey, thisWeek, month]);
  return (
    <section className="challenges">
      <h2 className="home-title">🏆 {t('Challenges')}</h2>
      <ul>
        {c.map((x) => {
          const done = x.have >= x.need;
          return (
            <li key={x.title} className={done ? 'done' : ''}>
              <span className="ch-icon" aria-hidden="true">{done ? '✅' : x.icon}</span>
              <span className="ch-body"><b>{x.title}</b><small>{x.text}</small>
                <span className="ch-bar"><i style={{ width: `${Math.min(100, (x.have / x.need) * 100)}%` }} /></span>
              </span>
              <em>{Math.min(x.have, x.need)}/{x.need}</em>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** Packs at home, with the ones running low first. */
export function PantryCard({ scored, onOpenRanked }: { scored: ScoredNoodle[]; onOpenRanked: (id: string) => void }) {
  const me = useMe();
  const items = Object.entries(me.pantry ?? {}).filter(([, n]) => n > 0).sort((a, b) => a[1] - b[1]);
  if (!items.length) return null;
  const byKey = new Map(scored.map((n) => [`r-${n.id}`, n]));
  return (
    <section className="pantry-card">
      <h2 className="home-title">🏠 {t('Your pantry')}</h2>
      <p className="small">{t('We ping you when a pack you have at home goes on special, so you can restock cheap.')}</p>
      <ul className="top-picks">
        {items.map(([k, count]) => {
          const l = labelFor(k), n = byKey.get(k);
          return (
            <li key={k}>
              <button onClick={() => k.startsWith('r-') && onOpenRanked(k.slice(2))}>
                <Thumb src={photoOf[k.slice(2)]} brand={l.brand} name={l.name} className="alt-thumb" />
                <span className="tp-body"><small>{l.brand}</small><b>{l.name}</b>
                  <em>{count <= 1 ? `⚠️ ${t('Last pack')}` : t('{n} packs left', { n: count })}{n?.scores.unitPrice != null ? ` · ${t('from {x}', { x: money(n.scores.unitPrice) })}` : ''}</em></span>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
