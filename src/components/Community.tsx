import { useEffect, useState } from 'react';
import { useMe, shrinkPhoto, labelFor } from '../me';
import { t } from '../i18n';
import { LOG_STORES } from '../prices';
import { AccountForm } from './Account';
import { Thumb } from './ui';
import { ReportButton } from './Social';

/* ---------- Community star ratings ---------- */
let ratingsCache: Promise<Record<string, [number, number]>> | null = null;
export function loadRatings() {
  ratingsCache ??= fetch('/api/ratings').then((r) => (r.ok ? r.json() : {})).catch(() => ({}));
  return ratingsCache;
}

/** "★ 4.2 · 12 people" for one noodle, once anyone has rated it. */
export function CommunityRating({ k }: { k: string }) {
  const [r, setR] = useState<[number, number] | null>(null);
  useEffect(() => { loadRatings().then((all) => setR(all[k] ?? null)); }, [k]);
  if (!r) return null;
  return (
    <span className="community">
      <b>★ {r[0].toFixed(1)}</b> {t('from {n} people', { n: r[1] })}
    </span>
  );
}

/* ---------- Noodles people added after a scan ---------- */
export interface Submission { id: number; barcode: string | null; brand: string; name: string; store: string | null; price: number | null; count: number; photo: string | null; created: number }

export function useSubmissions(barcode?: string | null) {
  const [list, setList] = useState<Submission[] | null>(null);
  useEffect(() => {
    if (barcode === null) return;
    const url = barcode ? `/api/submissions?barcode=${encodeURIComponent(barcode)}` : '/api/submissions';
    fetch(url).then((r) => (r.ok ? r.json() : [])).then(setList).catch(() => setList([]));
  }, [barcode]);
  return list;
}

export function SubmissionCard({ s }: { s: Submission }) {
  const per = s.price != null ? s.price / (s.count || 1) : null;
  return (
    <div className="sub-card">
      <Thumb src={s.photo} brand={s.brand} name={s.name} className="sub-thumb" />
      <span className="sub-body">
        <small>{s.brand}</small>
        <b>{s.name}</b>
        <em>{per != null ? `$${per.toFixed(2)} ${t('a pack')}` : ''}{s.store ? ` · ${s.store}` : ''}</em>
        <i className="sub-tag">{t('Added by the community')}</i>
      </span>
      <ReportButton kind="submission" id={s.id} />
    </div>
  );
}

/** Form to add a noodle the app doesn't know yet. Needs an account. */
export function AddNoodle({ barcode, guess, onDone }: { barcode?: string | null; guess?: string; onDone: () => void }) {
  const me = useMe();
  const [brand, setBrand] = useState(guess?.split(' ')[0] ?? '');
  const [name, setName] = useState(guess?.split(' ').slice(1).join(' ') ?? '');
  const [store, setStore] = useState(me.myStores[0] ?? 'Thai Kee');
  const [price, setPrice] = useState('');
  const [count, setCount] = useState('1');
  const [photo, setPhoto] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  if (!me.user) return <AccountForm reason={t('Sign in to add a noodle, so we can keep the list tidy.')} />;
  if (done) return <p className="small ok">✓ {t('Added. Thanks! Anyone who scans it now will see it.')}</p>;

  const send = async () => {
    setBusy(true); setErr(null);
    try {
      const r = await fetch('/api/submissions', {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ barcode, brand, name, store, price: Number(price) || null, count: Number(count) || 1, photo }),
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) setErr(j.error ? t(j.error) : t('Could not add it.')); else { setDone(true); onDone(); }
    } catch { setErr(t('No connection. Try again.')); }
    setBusy(false);
  };

  return (
    <div className="add-noodle">
      <h4>{t('Add this noodle')}</h4>
      {barcode && <small className="acct-hint">{t('Barcode')} {barcode}</small>}
      <label>{t('Brand')}<input value={brand} onChange={(e) => setBrand(e.target.value)} placeholder="YumYum" maxLength={40} /></label>
      <label>{t('Flavour / name')}<input value={name} onChange={(e) => setName(e.target.value)} placeholder={t('Chicken Flavour Instant Noodles')} maxLength={100} /></label>
      <div className="add-row">
        <label>{t('Where')}<select value={store} onChange={(e) => setStore(e.target.value)}>{LOG_STORES.map((s) => <option key={s}>{s}</option>)}</select></label>
        <label>{t('Price')} $<input inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value.replace(/[^\d.]/g, ''))} placeholder="0.80" /></label>
        <label>{t('Packs')}<input inputMode="numeric" value={count} onChange={(e) => setCount(e.target.value.replace(/\D/g, ''))} /></label>
      </div>
      <label className="photo-pick">
        {photo ? <img src={photo} alt="" /> : <span>📸 {t('Photo of the packet')}</span>}
        <input type="file" accept="image/*" capture="environment" hidden onChange={async (e) => { const f = e.target.files?.[0]; if (f) setPhoto(await shrinkPhoto(f)); }} />
      </label>
      {err && <p className="pc-err small">{err}</p>}
      <button className="fc-btn wide" disabled={busy || !brand.trim() || !name.trim()} onClick={send}>{busy ? '…' : t('Add noodle')}</button>
    </div>
  );
}

/* ---------- Shared shopping lists ---------- */
export async function shareList(keys: string[], name?: string) {
  const r = await fetch('/api/lists', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ keys, name }) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error ? t(j.error) : t('Could not share.'));
  const url = `${location.origin}/l/${j.id}`;
  const text = `${t('My noodle shopping list')}: ${url}`;
  if (navigator.share) await navigator.share({ title: 'Noodle Ranker', text, url }).catch(() => {});
  else { await navigator.clipboard?.writeText(url); alert(t('Link copied')); }
  return url;
}

/** Opens when someone follows a ?list= link. */
export function SharedListSheet({ id, onClose }: { id: string; onClose: () => void }) {
  const me = useMe();
  const [list, setList] = useState<{ name: string; keys: string[] } | null | 'missing'>(null);
  useEffect(() => {
    fetch(`/api/lists?id=${encodeURIComponent(id)}`).then((r) => (r.ok ? r.json() : 'missing')).then(setList).catch(() => setList('missing'));
  }, [id]);
  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet" onClick={(e) => e.stopPropagation()}>
        <button className="close" onClick={onClose} aria-label={t('Close')}>×</button>
        <h2>{t('Shared shopping list')}</h2>
        {list === null && <p className="small">…</p>}
        {list === 'missing' && <p className="small">{t('This list link has expired or is wrong.')}</p>}
        {list && list !== 'missing' && (
          <>
            {list.name && <p className="small">{t('From {x}', { x: list.name })}</p>}
            <ul className="shared-list">
              {list.keys.map((k) => { const l = labelFor(k); return <li key={k}><small>{l.brand}</small> {l.name}</li>; })}
            </ul>
            <button className="fc-btn wide" onClick={() => { list.keys.forEach((k) => { if (!me.inList(k)) me.toggleList(k); }); onClose(); }}>
              {t('Add all to my list')}
            </button>
          </>
        )}
      </div>
    </div>
  );
}
