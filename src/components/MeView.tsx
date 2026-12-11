import { NotifSettings } from './Notifs';
import { resetTips } from './Tip';
import { soundsOn, setSounds } from '../sound';
import { hapticsOn, setHaptics } from '../haptics';
import type { Look } from '../App';
import { enableTilt, stopTilt, tiltPref, tiltNeedsPermission } from '../gestures';
import { useCity } from '../city';
import { SwipeRow, removeSaved, removeFromList } from './Swipe';

function SoundToggle() {
  const [on, setOn] = useState(soundsOn);
  return (
    <button className={`chip sm ${on ? 'on' : ''}`} style={{ marginTop: 10, marginRight: 6 }} onClick={() => { setSounds(!on); setOn(!on); }}>
      {on ? `🔊 ${t('Sounds on')}` : `🔈 ${t('Turn on sounds')}`}
    </button>
  );
}

function HapticToggle() {
  const [on, setOn] = useState(hapticsOn);
  if (!matchMedia('(pointer: coarse)').matches) return null;
  return (
    <button className={`chip sm ${on ? 'on' : ''}`} style={{ marginTop: 10, marginRight: 6 }} aria-pressed={on} onClick={() => { setHaptics(!on); setOn(!on); }}>
      {on ? `📳 ${t('Haptics on')}` : `📴 ${t('Turn on haptics')}`}
    </button>
  );
}

function TiltToggle() {
  const [on, setOn] = useState(() => (tiltPref() ?? !tiltNeedsPermission()) && 'DeviceOrientationEvent' in window);
  if (!('DeviceOrientationEvent' in window) || !matchMedia('(pointer: coarse)').matches) return null;
  return (
    <button className={`chip sm ${on ? 'on' : ''}`} style={{ marginTop: 10, marginRight: 6 }}
      onClick={async () => { if (on) stopTilt(); else if (await enableTilt()) setOn(true); else alert(t('Motion access was refused. Allow it in Settings › Safari › Motion & Orientation Access.')); }}>
      ✨ {on ? t('3D tilt on') : t('Turn on 3D tilt')}
    </button>
  );
}
import { AccountCard } from './Account';
import { DiaryCard, Challenges, PantryCard } from './Habits';
import { enablePush, disablePush, syncWatch } from '../push';
import { FriendsSection, AdminPanel } from './Social';
import { shareList } from './Community';
import { t, LANGS, useLang } from '../i18n';
import { useMemo, useState } from 'react';
import type { ScoredNoodle } from '../types';
import { useMe, resolvePick, offersFor, badgesFor } from '../me';
import type { Pick } from '../picks';
import { RecipeSheet } from './FlashCard';
import { Thumb, EmptyState } from './ui';
import { Mascot } from './Mascot';
import { StreakCard } from './Streak';

const money = (x: number) => `$${x.toFixed(2)}`;

function Row({ p, right, onOpen, onRemove }: { p: Pick; right?: React.ReactNode; onOpen: (p: Pick) => void; onRemove?: () => void }) {
  const inner = (
    <>
      <Thumb src={p.image} brand={p.brand} name={p.name} className="me-thumb" />
      <div className="me-name"><small>{p.brand}</small><b>{p.name}</b></div>
      <div className="me-right">{right}</div>
    </>
  );
  // Saved and shopping list rows: swipe left to remove (the × button does the same).
  if (onRemove) return <SwipeRow className="me-row" onClick={() => onOpen(p)} onRemove={onRemove}>{inner}</SwipeRow>;
  return <li className="me-row" onClick={() => onOpen(p)}>{inner}</li>;
}

// Big chains are everywhere; the grocers with tracked prices are all in Sydney, so outside Sydney they go last and say so.
const CHAIN_STORES = ['Coles', 'Woolworths', 'Aldi', 'IGA'];
const SYDNEY_STORES = ['Thai Kee', 'Gong Grocer', 'Tong Li', 'KMall09', 'Umall'];

export default function MeView({ scored, specialIds, onOpenRanked, look, setLook, onBrowse }: { scored: ScoredNoodle[]; specialIds: Set<string>; onOpenRanked: (id: string) => void; onBrowse?: () => void; look: Look; setLook: (l: Look) => void }) {
  const { lang, setLang } = useLang();
  const me = useMe();
  const cityName = useCity();
  const inSydney = (cityName ?? 'Sydney') === 'Sydney';
  const storeOptions = inSydney ? [...SYDNEY_STORES, ...CHAIN_STORES, 'Asian Pantry'] : [...CHAIN_STORES, 'Asian Pantry', ...SYDNEY_STORES];
  const [open, setOpen] = useState<Pick | null>(null);
  // Ranked noodles open straight into the full page (scores, prices, nutrition, recipe).
  const jump = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  const openPick = (p: Pick) => (p.rankedId ? onOpenRanked(p.rankedId) : setOpen(p));

  const favs = useMemo(() => me.favs.map((k) => resolvePick(k, scored)).filter((p): p is Pick => !!p), [me.favs, scored]);
  const onSpecial = favs.filter((p) => p.special || (p.rankedId && specialIds.has(p.rankedId)));
  const badges = useMemo(() => badgesFor(me.tried, scored), [me.tried, scored]);
  const unique = new Set(me.tried.map((c) => c.key)).size;

  // Shopping list: best single store, and the cheapest way to split the shop.
  const plan = useMemo(() => {
    const items = me.list.map((k) => ({ key: k, pick: resolvePick(k, scored), offers: offersFor(k, scored) })).filter((x) => x.pick);
    const stores = new Map<string, { total: number; have: number }>();
    for (const it of items) for (const o of it.offers) {
      const s = stores.get(o.store) ?? { total: 0, have: 0 };
      s.total += o.perPack; s.have += 1; stores.set(o.store, s);
    }
    const ranked = [...stores.entries()].sort((a, b) => b[1].have - a[1].have || a[1].total - b[1].total);
    const split = new Map<string, { names: string[]; total: number }>();
    let splitTotal = 0;
    const noPrice: string[] = [];
    for (const it of items) {
      const o = it.offers[0];
      if (!o) { noPrice.push(it.pick!.name); continue; }
      const g = split.get(o.store) ?? { names: [], total: 0 };
      g.names.push(it.pick!.name); g.total += o.perPack; split.set(o.store, g); splitTotal += o.perPack;
    }
    return { items, best: ranked[0] ?? null, split: [...split.entries()], splitTotal, noPrice };
  }, [me.list, scored]);

  return (
    <div className="me">
      <StreakCard />
      {unique === 0 && me.favs.length === 0 ? (
        <section className="me-start">
          <Mascot mood="happy" size={72} />
          <div><b>{t('Start here')}</b><small>{t("Scan a packet, save a noodle or tick one you've tried. Your stats and badges show up here.")}</small></div>
        </section>
      ) : (
        <section className="me-stats">
          <button onClick={() => jump('me-tried')}><b>{unique}</b><span>{t('noodles tried')}</span></button>
          <button onClick={() => jump('me-badges')}><b>{badges.filter((b) => b.got).length}</b><span>{t('badges')}</span></button>
          <button onClick={() => jump('me-saved')}><b>{me.favs.length}</b><span>{t('saved')}</span></button>
        </section>
      )}

      {onSpecial.length > 0 && (
        <div className="alert">
          🔔 {t(onSpecial.length === 1 ? '{n} of your saved noodles is on special: {x}' : '{n} of your saved noodles are on special: {x}', { n: onSpecial.length, x: '' }).replace(/[:：]\s*$/, '')}
          <div className="alert-picks">
            {onSpecial.map((p) => <button key={p.key} onClick={() => openPick(p)}>{p.name} ›</button>)}
          </div>
        </div>
      )}

      <DiaryCard scored={scored} onOpenRanked={onOpenRanked} />
      <Challenges scored={scored} />
      <PantryCard scored={scored} onOpenRanked={onOpenRanked} />
      <AccountCard />
      <AdminPanel />
      <FriendsSection onOpenRanked={onOpenRanked} />

      <section>
        <h2 className="home-title">{t('Language')}</h2>
        <div className="chip-wrap" role="radiogroup" aria-label={t('Language')}>
          {LANGS.map((l) => (
            <button key={l.id} role="radio" aria-checked={lang === l.id} className={`chip sm ${lang === l.id ? 'on' : ''}`} onClick={() => setLang(l.id)}>{l.label}</button>
          ))}
        </div>
      </section>

      <section>
        <h2 className="home-title">{t('Look')}</h2>
        <div className="chip-wrap" role="radiogroup" aria-label={t('Light or dark')}>
          {([['auto', `📱 ${t('Match phone')}`], ['night', `🌆 ${t('Dark after 9pm')}`], ['light', `☀️ ${t('Light')}`], ['dark', `🌙 ${t('Dark')}`]] as const).map(([v, label]) => (
            <button key={v} role="radio" aria-checked={look === v} className={`chip sm ${look === v ? 'on' : ''}`} onClick={() => setLook(v)}>{label}</button>
          ))}
        </div>
        <TiltToggle />
        <SoundToggle />
        <HapticToggle />
        <button className="chip sm" style={{ marginTop: 10 }} onClick={() => { resetTips(); try { localStorage.removeItem('noodle-welcome-seen'); } catch { /* */ } location.reload(); }}>💡 {t('Show the tips again')}</button>
      </section>

      <section>
        <h2 className="home-title">{t('Where you shop')}</h2>
        <p className="small">{inSydney ? t('Pick your stores. Noodle lists then show your price next to the cheapest.') : t('Pick your stores. The grocer prices we track are from Sydney shops for now, so the big chains and online shops suit you best.')}</p>
        <div className="chip-wrap">
          {storeOptions.map((st) => (
            <button key={st} className={`chip sm ${me.myStores.includes(st) ? 'on' : ''}`} aria-pressed={me.myStores.includes(st)} onClick={() => me.toggleMyStore(st)}>
              {me.myStores.includes(st) ? '★ ' : ''}{st}{!inSydney && SYDNEY_STORES.includes(st) ? ` · ${t('Sydney')}` : ''}
            </button>
          ))}
        </div>
      </section>

      {me.ranks.length > 0 && (
        <section>
          <h2 className="home-title">{t('Your top noodles')}</h2>
          <p className="small">{t('Built from your "which was better?" picks after each check-in.')}</p>
          <ol className="me-list my-top">
            {me.ranks.map((k, i) => {
              const p = resolvePick(k, scored);
              if (!p) return null;
              const n = me.ranks.length;
              const score = n === 1 ? 10 : 10 - (i / (n - 1)) * 6;
              return (
                <Row key={k} p={p} onOpen={openPick}
                  right={<span className="my-score"><b>{score.toFixed(1)}</b><small>#{i + 1}</small></span>} />
              );
            })}
          </ol>
        </section>
      )}

      <section>
        <h2 className="home-title">{t('Deal alerts')}</h2>
        <p className="small">{t('Get a phone notification when a noodle you saved or put on your list goes on special, even when the app is closed.')}</p>
        <button className={`chip sm ${me.alerts ? 'on' : ''}`} onClick={async () => {
          // Off: stop deal pushes but keep the 9pm pick if it's on.
          if (me.alerts) { me.setAlerts(false); if (me.nightly) syncWatch([], true); else disablePush(); return; }
          const problem = await enablePush([...me.favs, ...me.list], me.nightly);
          if (problem) {
            // iPhone in Safari: show the add-to-Home-Screen steps instead of a plain message.
            if (/iPhone|iPad|iPod/.test(navigator.userAgent) && !(window as unknown as { PushManager?: unknown }).PushManager) window.dispatchEvent(new Event('noodle-install-help'));
            else alert(t(problem));
            return;
          }
          me.setAlerts(true);
        }}>{me.alerts ? `🔔 ${t('Alerts on')}` : `🔕 ${t('Turn on deal alerts')}`}</button>
      </section>

      <section>
        <h2 className="home-title">{t('Notification settings')}</h2>
        <NotifSettings />
      </section>

      <section>
        <h2 className="home-title" id="me-saved">{t('Saved')}</h2>
        {favs.length ? (
          <ul className="me-list">
            {favs.map((p) => (
              <Row key={p.key} p={p} onOpen={openPick} onRemove={() => removeSaved(me, p.key)}
                right={<><span className="me-price">{p.price != null && <b className="red">{money(p.price)}</b>}{(p.special || (p.rankedId && specialIds.has(p.rankedId))) && <i className="tag inline">{t('Deal')}</i>}</span>
                  <button className="x sm" aria-label={t('Remove from saved')} onClick={(e) => { e.stopPropagation(); removeSaved(me, p.key); }}>×</button></>} />
            ))}
          </ul>
        ) : <EmptyState mood="happy" text={t("Tap ♡ on any noodle to save it. You'll see here when it goes on special.")} action={t('Find noodles')} onAction={onBrowse} />}
      </section>

      <section>
        <h2 className="home-title">{t('Shopping list')}</h2>
        {plan.items.length ? (
          <>
            <ul className="me-list">
              {plan.items.map((it) => (
                <Row key={it.key} p={it.pick!} onOpen={openPick} onRemove={() => removeFromList(me, it.key)}
                  right={<button className="x" aria-label={t('Remove')} onClick={(e) => { e.stopPropagation(); removeFromList(me, it.key); }}>×</button>} />
              ))}
            </ul>
            {plan.best && (
              <div className="plan">
                <p><b>{t('One shop:')}</b> {t('{x} has {n} of {m}, about {p} for one of each.', { x: plan.best[0], n: plan.best[1].have, m: plan.items.length, p: money(plan.best[1].total) })}</p>
                {plan.split.length > 1 && (
                  <>
                    <p><b>{t('Cheapest split ({x}):', { x: money(plan.splitTotal) })}</b></p>
                    <ul>{plan.split.map(([store, g]) => <li key={store}>{store}: {g.names.join(', ')} ({money(g.total)})</li>)}</ul>
                  </>
                )}
                {plan.noPrice.length > 0 && <p className="small">{t('No price yet for {x}.', { x: plan.noPrice.join(', ') })}</p>}
              </div>
            )}
            <div className="chip-wrap">
              <button className="chip" onClick={async () => { try { await shareList(me.list, me.user?.name); } catch (e) { alert((e as Error).message); } }}>↗ {t('Share list')}</button>
              <button className="chip" onClick={me.clearList}>{t('Clear list')}</button>
            </div>
          </>
        ) : <EmptyState art="🛒" text={t('Tap "Add to list" on any noodle. The app works out the cheapest store for the lot.')} action={t('Find noodles')} onAction={onBrowse} />}
      </section>

      <section>
        <h2 className="home-title" id="me-badges">{t('Badges')}</h2>
        <div className="badges">
          {badges.map((b) => (
            <div key={b.id} className={`badge ${b.got ? 'got' : ''}`} title={t(b.how)}>
              <span>{b.emoji}</span><b>{t(b.name)}</b><small>{b.got ? t('Unlocked') : `${t(b.how)} · ${b.progress}`}</small>
            </div>
          ))}
        </div>
      </section>

      <section>
        <h2 className="home-title" id="me-tried">{t('My ratings')}</h2>
        {me.tried.length ? (
          <ul className="diary">
            {me.tried.map((c) => {
              const p = resolvePick(c.key, scored);
              if (!p) return null;
              return (
                <li key={c.key + c.date}>
                  {c.photo && <img src={c.photo} alt="" />}
                  <div>
                    <small>{new Date(c.date).toLocaleDateString(lang === 'en' ? 'en-AU' : lang, { day: 'numeric', month: 'short' })}</small>
                    <b onClick={() => openPick(p)}>{p.brand} {p.name}</b>
                    <span className="stars-static" aria-label={t('{n} stars', { n: c.rating })}>{'★'.repeat(c.rating)}{'☆'.repeat(5 - c.rating)}</span>
                    {c.note && <p>{c.note}</p>}
                  </div>
                  <button className="x" aria-label={t('Delete check-in')} onClick={() => me.removeCheckin(c.key, c.date)}>×</button>
                </li>
              );
            })}
          </ul>
        ) : <EmptyState mood="confused" text={t('Ate a noodle? Open it and tap "Tried it" to rate it and add a photo.')} />}
      </section>

      <p className="small">{t('Saved on this phone only.')}</p>
      {open && <RecipeSheet p={open} onClose={() => setOpen(null)} onOpenRanked={onOpenRanked} />}
      <p className="small legal"><a href="/privacy.html">{t('Privacy')}</a> · <a href="/terms.html">{t('Terms')}</a></p>
    </div>
  );
}
