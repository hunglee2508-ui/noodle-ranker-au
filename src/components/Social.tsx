import { useEffect, useMemo, useState } from 'react';
import { haptic } from '../haptics';
import { FindFriends } from './FindFriends';
import { useMe, labelFor, shrinkPhoto } from '../me';
import { t } from '../i18n';
import type { ScoredNoodle } from '../types';
import { weekId, weekOptions } from '../week';
import { AccountForm } from './Account';
import { claimPop } from '../popslot';
import { Thumb, ScoreBadge, SkeletonCards } from './ui';
import photos from '../data/photos.json';

const photoOf = photos as Record<string, string>;

async function call<T>(path: string, init?: RequestInit): Promise<{ ok: boolean; data: T & { error?: string } }> {
  try {
    const r = await fetch(path, { credentials: 'same-origin', headers: { 'content-type': 'application/json' }, ...init });
    return { ok: r.ok, data: await r.json().catch(() => ({})) };
  } catch { return { ok: false, data: { error: t('No connection. Try again.') } as T & { error?: string } }; }
}

const ago = (ms: number) => {
  const d = Math.floor((Date.now() - ms) / 86400_000);
  return d <= 0 ? t('today') : d === 1 ? t('yesterday') : t('{n} days ago', { n: d });
};

/* ---------- Report button (community noodles and bowl photos) ---------- */
export function ReportButton({ kind, id }: { kind: 'submission' | 'bowl'; id: number }) {
  const me = useMe();
  const [state, setState] = useState<'idle' | 'ask' | 'done'>('idle');
  if (!me.user) return null;
  if (state === 'done') return <span className="report done">{t('Reported. Thanks.')}</span>;
  if (state === 'ask') {
    return (
      <span className="report ask">
        {['Wrong info', 'Spam', 'Rude'].map((r) => (
          <button key={r} className="chip xs" onClick={async (e) => { e.stopPropagation(); await call('/api/reports', { method: 'POST', body: JSON.stringify({ kind, id, reason: r }) }); setState('done'); }}>{t(r)}</button>
        ))}
      </span>
    );
  }
  return <button className="report" aria-label={t('Report')} onClick={(e) => { e.stopPropagation(); setState('ask'); }}>⚑ {t('Report')}</button>;
}

/* ---------- Bowl photos ---------- */
export interface Bowl { id: number; k: string; photo: string; caption: string | null; created: number; by: string | null }

export function BowlGallery({ k }: { k: string }) {
  const me = useMe();
  const [bowls, setBowls] = useState<Bowl[] | null>(null);
  const [adding, setAdding] = useState(false);
  const load = () => fetch(`/api/bowls?key=${encodeURIComponent(k)}`).then((r) => (r.ok ? r.json() : [])).then(setBowls).catch(() => setBowls([]));
  useEffect(() => { load(); }, [k]);
  // Nobody has posted yet: one small button instead of an empty section.
  if (bowls && bowls.length === 0 && !adding) {
    return <button className="chip sm bowl-first" onClick={() => setAdding(true)}>📸 {t('Be the first to share a bowl of this')}</button>;
  }
  return (
    <section className="bowls">
      <div className="sec-head">
        <h4>{t('Bowls people made')}</h4>
        <button className="chip xs" onClick={() => setAdding((a) => !a)}>📸 {t('Add yours')}</button>
      </div>
      {adding && (me.user ? <BowlUpload k={k} onDone={() => { setAdding(false); load(); }} /> : <AccountForm reason={t('Sign in to share a photo of your bowl.')} />)}
      {!bowls && <SkeletonCards n={3} kind="tile" label={t('Loading bowls')} />}
      {bowls && bowls.length > 0 && (
        <div className="bowl-rail">
          {bowls.map((b) => (
            <figure key={b.id} className="bowl">
              <img src={b.photo} alt={b.caption ?? t('A bowl of noodles')} loading="lazy" />
              <figcaption>{b.caption && <span>{b.caption}</span>}<small>{b.by ?? ''} · {ago(b.created)}</small></figcaption>
              <ReportButton kind="bowl" id={b.id} />
            </figure>
          ))}
        </div>
      )}
    </section>
  );
}

export async function postBowl(k: string, photo: string, caption: string) {
  return call<{ id: number }>('/api/bowls', { method: 'POST', body: JSON.stringify({ key: k, photo, caption }) });
}

function BowlUpload({ k, onDone }: { k: string; onDone: () => void }) {
  const [photo, setPhoto] = useState<string | null>(null);
  const [caption, setCaption] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  return (
    <div className="add-noodle">
      <label className="photo-pick">
        {photo ? <img src={photo} alt="" /> : <span>📸 {t('Photo of your bowl')}</span>}
        <input type="file" accept="image/*" hidden onChange={async (e) => { const f = e.target.files?.[0]; if (f) setPhoto(await shrinkPhoto(f)); }} />
      </label>
      <label>{t('Caption (optional)')}<input value={caption} maxLength={140} onChange={(e) => setCaption(e.target.value)} placeholder={t('Added an egg and spring onion')} /></label>
      {err && <p className="pc-err small">{err}</p>}
      <button className="fc-btn wide" disabled={!photo || busy} onClick={async () => {
        setBusy(true); const r = await postBowl(k, photo!, caption); setBusy(false);
        if (r.ok) onDone(); else setErr(r.data.error ?? t('Could not post it.'));
      }}>{busy ? '…' : t('Share photo')}</button>
    </div>
  );
}

/* ---------- Noodle of the week vote ---------- */
interface VoteState { week: string; counts: Record<string, number>; mine: string | null; winner: { key: string; votes: number } | null }

export function useVote() {
  // Start from the last vote result this phone saw, so Noodle of the week doesn't swap a second after Home opens.
  const [v, setV] = useState<VoteState | null>(() => { try { return JSON.parse(localStorage.getItem('noodle-vote') ?? 'null'); } catch { return null; } });
  useEffect(() => { call<VoteState>('/api/vote').then((r) => { if (r.ok) { setV(r.data); try { localStorage.setItem('noodle-vote', JSON.stringify(r.data)); } catch { /* */ } } }); }, []);
  const vote = async (key: string) => {
    const r = await call<{ counts: Record<string, number>; mine: string }>('/api/vote', { method: 'POST', body: JSON.stringify({ key }) });
    if (r.ok) setV((s) => (s ? { ...s, counts: r.data.counts, mine: r.data.mine } : s));
    return r;
  };
  return { v, vote };
}

export function WeekVote({ scored, onOpenRanked, vote }: { scored: ScoredNoodle[]; onOpenRanked: (id: string) => void; vote: ReturnType<typeof useVote> }) {
  const me = useMe();
  const [needLogin, setNeedLogin] = useState(false);
  const options = useMemo(() => {
    const pool = [...scored].filter((n) => (n.scores.overall ?? 0) >= 55).sort((a, b) => a.id.localeCompare(b.id));
    return weekOptions(vote.v?.week ?? weekId(), pool, 4);
  }, [scored, vote.v?.week]);
  const total = options.reduce((s, n) => s + (vote.v?.counts[`r-${n.id}`] ?? 0), 0);
  const voted = !!vote.v?.mine;
  const [open, setOpen] = useState(false);
  if (!voted && !open) {
    return (
      <button className="vote-cta" onClick={() => setOpen(true)}>
        <span aria-hidden="true">🗳️</span>
        <span><b>{t('Vote: next noodle of the week')}</b><small>{total > 0 ? t('{n} votes so far', { n: total }) : t('4 noodles, one vote. Takes 2 seconds.')}</small></span>
        <em aria-hidden="true">›</em>
      </button>
    );
  }
  return (
    <section className="vote">
      <div className="sec-head">
        <h2 className="home-title">{t('Vote: next noodle of the week')}</h2>
        {voted && <span className="sec-count">{total === 1 ? t('1 vote') : t('{n} votes', { n: total })}</span>}
      </div>
      <p className="small">{voted ? t('Thanks! You can change your vote until Sunday.') : t('Pick the one you reckon is best. Winner shows here next week.')}</p>
      <div className="vote-grid">
        {options.map((n) => {
          const k = `r-${n.id}`, c = vote.v?.counts[k] ?? 0, pct = total ? Math.round((c / total) * 100) : 0;
          return (
            <div key={n.id} className={`vote-opt ${vote.v?.mine === k ? 'mine' : ''}`}>
              <button className="vote-pick" onClick={async () => {
                if (!me.user) { setNeedLogin(true); return; }
                haptic(10); await vote.vote(k);
              }}>
                <Thumb src={photoOf[n.id]} brand={n.brand} name={n.name} className="vote-img" />
                <span className="vote-name"><small>{n.brand.replace(/\s*\(.*\)/, '')}</small>{n.name.replace(/\s*\([^)]*[一-鿿][^)]*\)/, '')}</span>
                {voted && <span className="vote-bar" style={{ width: `${pct}%` }} aria-hidden="true" />}
                {voted && <b className="vote-pct">{pct}%</b>}
              </button>
              <button className="vote-info" aria-label={t('Details')} onClick={() => onOpenRanked(n.id)}>i</button>
            </div>
          );
        })}
      </div>
      {needLogin && !me.user && <AccountForm reason={t('Sign in to vote. One vote per person keeps it fair.')} />}
    </section>
  );
}

/* ---------- Friends and top tasters ---------- */
interface Taster { id: string; name: string; n: number }
interface FriendRow { id: string; name: string; k: string | null; rating: number | null; updated: number | null; reacts?: string | null; mine?: string | null }
interface CrewRow { id: string; name: string; n: number }
const REACTS = ['🔥', '😋', '🤤', '🌶️', '🤢'];

export async function shareProfile(id: string, name: string) {
  const url = `${location.origin}/u/${id}`;
  const text = t('Follow {x} on Noodle Ranker', { x: name });
  if (navigator.share) await navigator.share({ title: 'Noodle Ranker', text, url }).catch(() => {});
  else { await navigator.clipboard?.writeText(url); alert(t('Link copied')); }
}

export function FriendsSection({ onOpenRanked }: { onOpenRanked: (id: string) => void }) {
  const me = useMe();
  const [data, setData] = useState<{ top: Taster[]; friends: FriendRow[]; crew?: CrewRow[]; me?: string | null } | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  useEffect(() => { call<{ top: Taster[]; friends: FriendRow[]; crew?: CrewRow[]; me?: string | null }>('/api/social').then((r) => r.ok && setData(r.data)); }, [me.user?.id]);
  const react = async (f: FriendRow, emoji: string) => {
    const next = f.mine === emoji ? null : emoji;
    haptic(8);
    setData((d) => d && { ...d, friends: d.friends.map((x) => (x.id === f.id && x.k === f.k ? { ...x, mine: next, reacts: (x.reacts ?? '').replace(f.mine ?? '\u0000', '') + (next ?? '') } : x)) });
    const l = labelFor(f.k!);
    await call('/api/react', { method: 'POST', body: JSON.stringify({ owner: f.id, key: f.k, emoji: next, title: `${l.brand} ${l.name}`.trim() }) });
  };
  const feed = (data?.friends ?? []).filter((f) => f.k);
  const following = [...new Map((data?.friends ?? []).map((f) => [f.id, f.name])).entries()];
  return (
    <section className="friends">
      <h2 className="home-title">{t('Friends')}</h2>
      {me.user ? (
        <div className="chip-wrap">
          <button className="chip sm" onClick={() => shareProfile(me.user!.id, me.user!.name)}>🔗 {t('Invite friends to follow you')}</button>
          {following.map(([id, name]) => <button key={id} className="chip sm" onClick={() => setOpen(id)}>{name}</button>)}
        </div>
      ) : null}
      {me.user ? <FindFriends onOpen={setOpen} /> : <p className="small">{t('Sign in above, then send friends your link to see what each other rates.')}</p>}
      {feed.length > 0 && (
        <ul className="friend-feed">
          {feed.slice(0, 8).map((f) => {
            const l = labelFor(f.k!);
            return (
              <li key={`${f.id}${f.k}`}>
                <button onClick={() => (f.k!.startsWith('r-') ? onOpenRanked(f.k!.slice(2)) : setOpen(f.id))}>
                  <span className="acct-avatar sm" aria-hidden="true">{f.name.slice(0, 1).toUpperCase()}</span>
                  <span><b>{f.name}</b> {t('rated')} {l.brand} {l.name} <em>{'★'.repeat(f.rating ?? 0)}</em><small>{f.updated ? ago(f.updated) : ''}</small></span>
                </button>
                <span className="reacts">
                  {REACTS.map((e) => {
                    const c = [...(f.reacts ?? '')].join('').split(e).length - 1;
                    return <button key={e} className={f.mine === e ? 'on' : ''} onClick={() => react(f, e)} aria-label={e}>{e}{c > 0 && <small>{c}</small>}</button>;
                  })}
                </span>
              </li>
            );
          })}
        </ul>
      )}
      {data?.crew && data.crew.length >= 2 && (
        <>
          <h4>⚔️ {t('Crew battle: new noodles this month')}</h4>
          <ol className="tasters crew">
            {data.crew.map((p, i) => (
              <li key={p.id} className={p.id === data.me ? 'me' : ''}><button onClick={() => p.id !== data.me && setOpen(p.id)}>
                <span className="taster-rank">{['🥇', '🥈', '🥉'][i] ?? i + 1}</span>
                <b>{p.id === data.me ? t('You') : p.name}</b><em>{t('{n} noodles rated', { n: p.n })}</em>
              </button></li>
            ))}
          </ol>
        </>
      )}
      {data && data.top.length >= 3 && (
        <>
          <h4>{t('Top tasters this month')}</h4>
          <ol className="tasters">
            {data.top.map((p, i) => (
              <li key={p.id}><button onClick={() => setOpen(p.id)}>
                <span className="taster-rank">{['🥇', '🥈', '🥉'][i] ?? i + 1}</span>
                <b>{p.name}</b><em>{t('{n} noodles rated', { n: p.n })}</em>
              </button></li>
            ))}
          </ol>
        </>
      )}
      {open && <ProfileSheet id={open} onClose={() => setOpen(null)} onOpenRanked={(id) => { setOpen(null); onOpenRanked(id); }} />}
    </section>
  );
}

interface Profile { id: string; name: string; handle?: string | null; ratings: { k: string; rating: number; updated: number }[]; following: boolean; followsMe?: boolean; followers: number; me: boolean }

export function ProfileSheet({ id, onClose, onOpenRanked }: { id: string; onClose: () => void; onOpenRanked: (id: string) => void }) {
  const me = useMe();
  const [p, setP] = useState<Profile | null | 'missing'>(null);
  const [needLogin, setNeedLogin] = useState(false);
  useEffect(() => { call<Profile>(`/api/social?user=${encodeURIComponent(id)}`).then((r) => setP(r.ok ? r.data : 'missing')); }, [id, me.user?.id]);
  const follow = async (on: boolean) => {
    if (!me.user) { setNeedLogin(true); return; }
    const r = await call('/api/social', { method: 'POST', body: JSON.stringify({ id, follow: on }) });
    if (r.ok && p && p !== 'missing') { setP({ ...p, following: on, followers: p.followers + (on ? 1 : -1) }); if (on) { haptic([10, 30, 10]); } }
  };
  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet" onClick={(e) => e.stopPropagation()}>
        <button className="close" onClick={onClose} aria-label={t('Close')}>×</button>
        {p === null && <p className="small">…</p>}
        {p === 'missing' && <p className="small">{t('This profile is private or gone.')}</p>}
        {p && p !== 'missing' && (
          <>
            <div className="profile-head">
              <span className="acct-avatar lg" aria-hidden="true">{p.name.slice(0, 1).toUpperCase()}</span>
              <div><h2>{p.name}{p.followsMe && !p.me && <span className="follows-you">{t('Follows you')}</span>}</h2><small>{p.handle ? `@${p.handle} · ` : ''}{t('{n} rated', { n: p.ratings.length })} · {t('{n} followers', { n: p.followers })}</small></div>
            </div>
            {!p.me && (
              <button className={`fc-btn wide ${p.following ? 'ghost' : ''}`} onClick={() => follow(!p.following)}>{p.following ? (p.followsMe ? `🤝 ${t('Mates')}` : `✓ ${t('Following')}`) : p.followsMe ? t('Follow back') : t('Follow')}</button>
            )}
            {needLogin && !me.user && <AccountForm reason={t('Sign in to follow people.')} />}
            <h4>{t('Their ratings')}</h4>
            {p.ratings.length === 0 && <p className="small">{t('Nothing rated yet.')}</p>}
            <ul className="profile-ratings">
              {p.ratings.map((r) => {
                const l = labelFor(r.k);
                return (
                  <li key={r.k}><button disabled={!r.k.startsWith('r-')} onClick={() => onOpenRanked(r.k.slice(2))}>
                    <Thumb src={photoOf[r.k.slice(2)]} brand={l.brand} name={l.name} className="alt-thumb" />
                    <span className="alt-body"><small>{l.brand}</small><b>{l.name}</b></span>
                    <em className="stars">{'★'.repeat(r.rating)}<span>{'★'.repeat(5 - r.rating)}</span></em>
                  </button></li>
                );
              })}
            </ul>
          </>
        )}
      </div>
    </div>
  );
}

/* ---------- Install guide ---------- */
interface BIPEvent extends Event { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> }

export function InstallGuide({ fromLink = false }: { fromLink?: boolean }) {
  const [bip, setBip] = useState<BIPEvent | null>(null);
  const [show, setShow] = useState(false);
  const [help, setHelp] = useState(false);
  const standalone = typeof window !== 'undefined' && (matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true);
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent);
  const seen = () => { try { return Number(localStorage.getItem('noodle-install-seen') ?? 0); } catch { return 0; } };
  useEffect(() => {
    if (standalone) return;
    const onBip = (e: Event) => { e.preventDefault(); setBip(e as BIPEvent); };
    window.addEventListener('beforeinstallprompt', onBip);
    // Deal alerts on iPhone need the app on the Home Screen: show the steps when asked.
    const onHelp = () => { setHelp(true); setShow(true); };
    window.addEventListener('noodle-install-help', onHelp);
    // Show after a couple of visits, not on the very first, and at most once a fortnight.
    let visits = 0;
    try { visits = Number(localStorage.getItem('noodle-visits') ?? 0) + 1; localStorage.setItem('noodle-visits', String(visits)); } catch { /* ignore */ }
    // Someone opened a shared link: offer the app after they've had a look. Otherwise from the 2nd visit, once a fortnight.
    const t0 = window.setTimeout(() => { if ((fromLink || (visits >= 2 && Date.now() - seen() > 14 * 86400_000)) && claimPop('install')) setShow(true); }, fromLink ? 4000 : 6000);
    return () => { window.removeEventListener('beforeinstallprompt', onBip); window.removeEventListener('noodle-install-help', onHelp); window.clearTimeout(t0); };
  }, []);
  if (standalone || !show || (!ios && !bip)) return null;
  const close = () => { setShow(false); try { localStorage.setItem('noodle-install-seen', String(Date.now())); } catch { /* ignore */ } };
  return (
    <div className="install" role="dialog" aria-label={t('Install the app')}>
      <img src="/icons/icon-192.png" alt="" />
      <div>
        <b>{help ? t('Deal alerts need the app on your Home Screen') : fromLink ? t('Get the Noodle Ranker app, free') : t('Put Noodle Ranker on your home screen')}</b>
        {ios
          ? (() => { const [a, b] = t('Tap {icon} Share at the bottom of Safari, then Add to Home Screen.').split('{icon}'); return <small>{a}<span className="ios-share" aria-label={t('Share')}>⬆︎</span>{b}</small>; })()
          : <small>{t('Opens full screen, works offline, and can buzz you when your noodles are on special.')}</small>}
      </div>
      {!ios && bip && <button className="fc-btn" onClick={async () => { await bip.prompt(); close(); }}>{t('Install')}</button>}
      <button className="install-x" onClick={close} aria-label={t('Close')}>×</button>
    </div>
  );
}

/* ---------- Moderation (admins only) ---------- */
interface ModItem { id: number; brand?: string; name?: string; noodle_key?: string; photo: string | null; caption?: string | null; hidden: number; reports: number; by: string | null; created: number }
interface ModData { submissions: ModItem[]; bowls: ModItem[]; errors: { message: string; at: string; agent: string; created: number }[]; stats: Record<string, number> }

export function AdminPanel() {
  const me = useMe();
  const [d, setD] = useState<ModData | null>(null);
  const [tab, setTab] = useState<'submission' | 'bowl' | 'errors'>('submission');
  const load = () => call<ModData>('/api/admin').then((r) => r.ok && setD(r.data));
  useEffect(() => { if (me.user?.admin) load(); }, [me.user?.admin]);
  if (!me.user?.admin) return null;
  const set = async (kind: string, id: number, hidden: boolean) => { await call('/api/admin', { method: 'POST', body: JSON.stringify({ kind, id, hidden }) }); load(); };
  const items = tab === 'submission' ? d?.submissions : tab === 'bowl' ? d?.bowls : null;
  return (
    <section className="admin">
      <h2 className="home-title">🛡️ {t('Moderation')}</h2>
      {d?.stats && <p className="small">{Object.entries(d.stats).map(([k, v]) => `${v} ${k}`).join(' · ')}</p>}
      <div className="chip-wrap">
        {([['submission', 'Added noodles'], ['bowl', 'Bowl photos'], ['errors', 'App errors']] as const).map(([k, l]) => (
          <button key={k} className={`chip sm ${tab === k ? 'on' : ''}`} onClick={() => setTab(k)}>{t(l)}</button>
        ))}
      </div>
      {items && (
        <ul className="mod-list">
          {items.length === 0 && <li className="small">{t('Nothing here.')}</li>}
          {items.map((x) => (
            <li key={x.id} className={x.hidden ? 'hidden' : ''}>
              {x.photo ? <img src={x.photo} alt="" /> : <span className="mod-noimg" />}
              <span><b>{x.brand ? `${x.brand} ${x.name}` : labelFor(x.noodle_key ?? '').name}</b>
                <small>{x.by ?? '?'} · {ago(x.created)}{x.reports ? ` · ⚑ ${x.reports}` : ''}{x.hidden ? ` · ${t('hidden')}` : ''}</small></span>
              <button className="chip xs" onClick={() => set(tab, x.id, !x.hidden)}>{x.hidden ? t('Show') : t('Hide')}</button>
            </li>
          ))}
        </ul>
      )}
      {tab === 'errors' && (
        <ul className="mod-list errors">
          {(d?.errors ?? []).length === 0 && <li className="small">{t('No errors. Nice.')}</li>}
          {(d?.errors ?? []).map((e, i) => <li key={i}><span><b>{e.message}</b><small>{e.at} · {ago(e.created)} · {e.agent.slice(0, 60)}</small></span></li>)}
        </ul>
      )}
    </section>
  );
}

export { ScoreBadge };
