import { Tip } from './Tip';
import { haptic } from '../haptics';
import { t, rt } from '../i18n';
import { useState } from 'react';
import type { Pick } from '../picks';
import { labelFor, useMe, shrinkPhoto } from '../me';
import { postBowl } from './Social';
import { SendToFriend } from './Notifs';
import { useTargets, setTarget } from '../notifPrefs';
import { createPortal } from 'react-dom';
import qrcode from 'qrcode-generator';
import { play } from '../sound';

/* ---------- Share card: a story-sized image of one noodle ---------- */

function loadImg(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const i = new Image();
    i.crossOrigin = 'anonymous';
    i.onload = () => resolve(i);
    i.onerror = () => resolve(null);
    i.src = src;
  });
}

/** Shop photos can't be drawn onto a canvas directly, so fetch them through our own server. */
const viaProxy = (src: string) => (src.startsWith('http') && !src.startsWith(location.origin) ? `/api/img?u=${encodeURIComponent(src)}` : src);

/** Word wrap that also breaks Chinese/Korean text, which has no spaces. */
function wrap(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, maxW: number, lh: number, maxLines: number) {
  const tokens = text.match(/[　-鿿가-힯]|[^\s　-鿿가-힯]+\s*|\s+/g) ?? [text];
  const lines: string[] = [];
  let line = '';
  for (const tok of tokens) {
    const test = line + tok;
    if (ctx.measureText(test.trimEnd()).width > maxW && line.trim()) { lines.push(line.trimEnd()); line = tok.trimStart(); }
    else line = test;
  }
  if (line.trim()) lines.push(line.trimEnd());
  const shown = lines.slice(0, maxLines);
  if (lines.length > maxLines) {
    let last = shown[maxLines - 1];
    while (last.length > 1 && ctx.measureText(last + '…').width > maxW) last = last.slice(0, -1);
    shown[maxLines - 1] = last + '…';
  }
  shown.forEach((l, k) => ctx.fillText(l, x, y + k * lh));
  return shown.length;
}

/** A QR code that opens this noodle in the app, drawn with the canvas. */
function drawQr(ctx: CanvasRenderingContext2D, url: string, x: number, y: number, size: number) {
  const q = qrcode(0, 'M');
  q.addData(url); q.make();
  const n = q.getModuleCount(), cell = size / n;
  ctx.fillStyle = '#fff'; ctx.fillRect(x - 14, y - 14, size + 28, size + 28);
  ctx.fillStyle = '#4A2C1A';
  for (let r = 0; r < n; r++) for (let c2 = 0; c2 < n; c2++) if (q.isDark(r, c2)) ctx.fillRect(x + c2 * cell, y + r * cell, Math.ceil(cell), Math.ceil(cell));
}

const linkFor = (p: Pick) => (p.key.startsWith('r-') ? `${location.origin}/n/${p.key.slice(2)}` : location.origin);

export async function makeShareCard(p: Pick): Promise<Blob | null> {
  const W = 1080, H = 1920;
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const ctx = c.getContext('2d')!;
  await document.fonts?.ready;
  const cjk = '"Noto Sans SC", "Noto Sans KR", "PingFang SC", "Apple SD Gothic Neo", sans-serif';
  // packet yellow + red top with a wavy noodle edge
  ctx.fillStyle = '#F2B33D'; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#C8401E'; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(W, 0); ctx.lineTo(W, 390);
  for (let x = W; x > -60; x -= 60) ctx.quadraticCurveTo(x - 15, 420, x - 30, 390), ctx.quadraticCurveTo(x - 45, 360, x - 60, 390);
  ctx.lineTo(0, 0); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#F2B33D'; ctx.font = '120px "Dela Gothic One", sans-serif';
  ctx.fillText('Noodle', 70, 170); ctx.fillText('Ranker', 70, 300);
  ctx.fillStyle = '#fff'; ctx.font = `700 40px "Plus Jakarta Sans", ${cjk}`;
  ctx.fillText(t("Tonight's noodle:"), 70, 360);
  // white sticker card
  const x0 = 70, y0 = 470, cw = W - 140, ch = 1100;
  ctx.fillStyle = '#4A2C1A'; ctx.beginPath(); ctx.roundRect(x0 + 16, y0 + 16, cw, ch, 48); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.roundRect(x0, y0, cw, ch, 48); ctx.fill();
  ctx.strokeStyle = '#4A2C1A'; ctx.lineWidth = 8; ctx.stroke();
  const img = p.image ? (await loadImg(viaProxy(p.image))) : null;
  if (img) {
    const box = 560, s = Math.min(box / img.width, box / img.height);
    ctx.drawImage(img, x0 + (cw - img.width * s) / 2, y0 + 40, img.width * s, img.height * s);
  } else {
    ctx.font = '280px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('🍜', W / 2, y0 + 400); ctx.textAlign = 'left';
  }
  if (p.score != null) {
    ctx.fillStyle = '#4A2C1A'; ctx.beginPath(); ctx.arc(x0 + cw - 110, y0 + 110, 80, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#F2B33D'; ctx.font = '72px "Dela Gothic One", sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(String(p.score), x0 + cw - 110, y0 + 135); ctx.textAlign = 'left';
  }
  const tx = x0 + 50, tw = cw - 100;
  let y = y0 + 680;
  ctx.fillStyle = '#7A5A44'; ctx.font = `700 38px "Plus Jakarta Sans", ${cjk}`;
  wrap(ctx, p.brand.replace(/\s*\(.*\)/, '').toUpperCase(), tx, y, tw, 46, 1);
  ctx.fillStyle = '#4A2C1A'; ctx.font = `62px "Dela Gothic One", ${cjk}`;
  const name = p.name.replace(/\s*\([^)]*[一-鿿][^)]*\)/, '');
  const nameLines = wrap(ctx, name, tx, y + 84, tw, 74, 2);
  y = y + 84 + (nameLines - 1) * 74 + 88;
  ctx.fillStyle = '#C8401E'; ctx.font = `800 54px "Plus Jakarta Sans", ${cjk}`;
  if (p.price != null) { wrap(ctx, `$${p.price.toFixed(2)} ${t('a pack')}${p.store ? ` ${t('at {x}', { x: p.store })}` : ''}`, tx, y, tw, 62, 1); y += 84; }
  ctx.fillStyle = '#4A2C1A'; ctx.font = `700 40px "Plus Jakarta Sans", ${cjk}`;
  wrap(ctx, `🍳 ${t('Make it:')} ${rt(p.recipe.title)}`, tx, y, tw, 52, 2);
  // Footer: QR code that opens this noodle, plus the address
  const qr = 210, qx = W - 70 - qr, qy = H - 70 - qr;
  drawQr(ctx, linkFor(p), qx, qy, qr);
  ctx.fillStyle = '#4A2C1A'; ctx.font = `800 44px "Plus Jakarta Sans", ${cjk}`;
  wrap(ctx, t('Scan to see prices & where to buy'), 70, H - 190, qx - 110, 54, 2);
  ctx.font = '700 36px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('noodle-ranker-au.pages.dev', 70, H - 74);
  return new Promise((resolve) => {
    try { c.toBlob((b) => resolve(b), 'image/png'); } catch { resolve(null); }
  });
}

async function shareNoodle(p: Pick) {
  let blob = await makeShareCard(p);
  if (!blob) {
    // The store's photo blocked export: redraw without it.
    blob = await makeShareCard({ ...p, image: null });
  }
  if (!blob) return;
  const file = new File([blob], `${p.brand}-${p.name}`.replace(/[^\w-]+/g, '-').slice(0, 60) + '.png', { type: 'image/png' });
  // Ranked noodles get their own link, which shows a preview card in chat apps.
  const url = linkFor(p);
  const text = `${t('{x} - found on Noodle Ranker', { x: `${p.brand} ${p.name}` })} ${url}`;
  if (navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file], text }); return; } catch { /* cancelled */ return; }
  }
  if (navigator.share) { try { await navigator.share({ title: `${p.brand} ${p.name}`, text, url }); return; } catch { return; } }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(file);
  a.download = file.name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}

/* ---------- Check-in sheet ---------- */

export function CheckinSheet({ p, onClose }: { p: Pick; onClose: () => void }) {
  const me = useMe();
  const [rating, setRating] = useState(0);
  const [note, setNote] = useState('');
  const [photo, setPhoto] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [sharePhoto, setSharePhoto] = useState(true);
  // Beli-style: after checking in, place it in your own list by asking "which was better?"
  const others = me.ranks.filter((k) => k !== p.key);
  const [range, setRange] = useState<[number, number] | null>(null);
  const save = () => {
    me.checkin({ key: p.key, rating, note: note.trim(), photo, date: new Date().toISOString() });
    if (photo && sharePhoto && me.user) postBowl(p.key, photo, note.trim().slice(0, 140));
    if (others.length) setRange([0, others.length]); else { me.placeRank(p.key, 0); onClose(); }
  };
  if (range) {
    const [lo, hi] = range;
    const mid = Math.floor((lo + hi) / 2);
    const done = (i: number) => { me.placeRank(p.key, i); onClose(); };
    const pick = (better: boolean) => {
      const next: [number, number] = better ? [lo, mid] : [mid + 1, hi];
      if (next[0] >= next[1]) done(next[0]); else setRange(next);
    };
    const vs = labelFor(others[mid]);
    const asked = Math.ceil(Math.log2(others.length + 1));
    return (
      <div className="sheet-backdrop" onClick={() => done(Math.floor((lo + hi) / 2))}>
        <div className="sheet rank-sheet" onClick={(e) => e.stopPropagation()}>
          <h2>{t('Which did you like more?')}</h2>
          <p className="small">{t('Up to {n} quick picks puts it in your own top list.', { n: asked })}</p>
          <div className="rank-vs">
            <button onClick={() => pick(true)}><small>{p.brand}</small><b>{p.name}</b><em>{t('just tried')}</em></button>
            <span>{t('vs')}</span>
            <button onClick={() => pick(false)}><small>{vs.brand}</small><b>{vs.name}</b><em>{t('#{n} on your list', { n: mid + 1 })}</em></button>
          </div>
          <button className="chip" onClick={() => done(mid)}>{t('Too tough, about the same')}</button>
        </div>
      </div>
    );
  }
  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet" onClick={(e) => e.stopPropagation()}>
        <button className="close" onClick={onClose} aria-label={t('Close')}>×</button>
        <span className="brand">{p.brand}</span>
        <h2>{p.name}</h2>
        <h4>{t('How was it?')}</h4>
        <div className="stars" role="radiogroup" aria-label={t('Your rating')}>
          {[1, 2, 3, 4, 5].map((n) => (
            <button key={n} role="radio" aria-checked={rating === n} className={n <= rating ? 'on' : ''} onClick={() => setRating(n)}>★</button>
          ))}
        </div>
        <textarea className="search" rows={3} placeholder={t('Add egg next time, too salty, perfect with cheese…')} value={note} onChange={(e) => setNote(e.target.value)} />
        <label className="photo-pick">
          {photo ? <img src={photo} alt={t('Your photo')} /> : <span>📸 {t('Add a photo')}</span>}
          <input type="file" accept="image/*" capture="environment" hidden
            onChange={async (e) => {
              const f = e.target.files?.[0];
              if (!f) return;
              setBusy(true);
              try { setPhoto(await shrinkPhoto(f)); } finally { setBusy(false); }
            }} />
        </label>
        {photo && me.user && (
          <label className="check-row"><input type="checkbox" checked={sharePhoto} onChange={(e) => setSharePhoto(e.target.checked)} /> {t('Share my bowl photo with everyone')}</label>
        )}
        <button className="fc-btn wide" disabled={!rating || busy} onClick={save}>
          {rating ? t('Check in') : t('Tap the stars to rate it')}
        </button>
      </div>
    </div>
  );
}

/* ---------- The row of actions shown on a noodle ---------- */

export function ActionBar({ p }: { p: Pick }) {
  const me = useMe();
  const [checking, setChecking] = useState(false);
  const triedCount = me.tried.filter((c) => c.key === p.key).length;
  const [sharing, setSharing] = useState(false);
  const [burst, setBurst] = useState(false);
  const [ateFlash, setAteFlash] = useState(false);
  const [sending, setSending] = useState(false);
  const [targeting, setTargeting] = useState(false);
  const targets = useTargets();
  const target = targets[p.key];
  return (
    <div className="actions">
      {targeting && <TargetSheet k={p.key} title={`${p.brand} ${p.name}`.trim()} now={p.price ?? null} current={target ?? null} onClose={() => setTargeting(false)} />}
      {sending && <SendToFriend k={p.key} title={`${p.brand} ${p.name}`.trim()} onClose={() => setSending(false)} />}
      <button className={`fav-btn ${me.isFav(p.key) ? 'on' : ''} ${burst ? 'burst' : ''}`} aria-pressed={me.isFav(p.key)}
        onClick={() => { if (!me.isFav(p.key)) { setBurst(true); play('pop'); haptic([10, 30, 10]); window.setTimeout(() => setBurst(false), 700); } me.toggleFav(p.key); }}>
        {burst && <span className="hearts" aria-hidden="true">{Array.from({ length: 8 }, (_, i) => <i key={i} style={{ ['--a' as string]: `${i * 45}deg` }}>♥</i>)}</span>}
        {me.isFav(p.key) ? `♥ ${t('Saved')}` : `♡ ${t('Save')}`}
      </button>
      <button onClick={() => { haptic(8); setChecking(true); }}>{triedCount ? `✓ ${t('Tried it')} ×${triedCount}` : `✓ ${t('Tried it')}`}</button>
      <button className={me.inList(p.key) ? 'on' : ''} onClick={() => me.toggleList(p.key)} aria-pressed={me.inList(p.key)}>
        {me.inList(p.key) ? `🛒 ${t('On list')}` : `🛒 ${t('Add to list')}`}
      </button>
      <button disabled={sharing} onClick={async () => { setSharing(true); try { await shareNoodle(p); } finally { setSharing(false); } }}>
        {sharing ? '…' : `↗ ${t('Share')}`}
      </button>
      <button className="wide send-mate" onClick={() => { haptic(8); setSending(true); }}>📨 {t('Send to a mate')}</button>
      <button className={`wide target-btn ${target ? 'on' : ''}`} onClick={() => { haptic(8); setTargeting(true); }}>
        🎯 {target ? t('Alert at ${p} or less', { p: target.toFixed(2) }) : t('Price alert')}
      </button>
      <button className={`wide ${me.compare.includes(p.key) ? 'on' : ''}`} onClick={() => { haptic(8); me.toggleCompare(p.key); }} aria-pressed={me.compare.includes(p.key)}>
        {me.compare.includes(p.key) ? `⚖️ ${t('In compare')}` : me.compare.length === 1 ? `⚖️ ${t('Compare with the other one')}` : `⚖️ ${t('Compare')}`}
      </button>
      <div className="ate-row">
        <button className="ate-btn" onClick={() => { haptic([8, 40, 8]); me.ate(p.key, p.price ?? null); play('slurp'); setAteFlash(true); window.setTimeout(() => setAteFlash(false), 1600); }}>
          {ateFlash ? `🔥 ${t('Logged!')}` : `🍜 ${t('Ate one')}`}
          {ateFlash && <span className="hearts flames" aria-hidden="true">{[0, 1, 2, 3, 4, 5].map((i) => <i key={i} style={{ ['--a' as string]: `${i * 60 - 150}deg` }}>🔥</i>)}</span>}
        </button>
        <span className="pantry" aria-label={t('Packs at home')}>
          <small>🏠 {t('In pantry')}</small>
          <button onClick={() => me.setPantry(p.key, (me.pantry?.[p.key] ?? 0) - 1)} aria-label={t('One less')}>−</button>
          <b>{me.pantry?.[p.key] ?? 0}</b>
          <button onClick={() => me.setPantry(p.key, (me.pantry?.[p.key] ?? 0) + 1)} aria-label={t('One more')}>+</button>
        </span>
        <span className="ate-hint"><Tip id="actions" icon="🍜">{t('Save: get told when it\'s on special. Add to list: builds your shopping basket. Ate one: logs it to your diary and streak. In pantry: packs you have at home, we ping you when they\'re cheap.')}</Tip></span>
      </div>
      {checking && <CheckinSheet p={p} onClose={() => setChecking(false)} />}
    </div>
  );
}

/* ---------- Price target: tell me when it's at or under $X a pack ---------- */
function TargetSheet({ k, title, now, current, onClose }: { k: string; title: string; now: number | null; current: number | null; onClose: () => void }) {
  const suggest = current ?? (now ? Math.max(0.1, Math.floor(now * 0.85 * 20) / 20) : 1);
  const [val, setVal] = useState(suggest.toFixed(2));
  const num = Number(val);
  const ok = num > 0 && num < 100;
  return createPortal(
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet target-sheet" role="dialog" aria-label={t('Price alert')} onClick={(e) => e.stopPropagation()}>
        <button className="close" onClick={onClose} aria-label={t('Close')}>×</button>
        <h2>🎯 {t('Price alert')}</h2>
        <p className="small">{title}{now != null ? ` · ${t('cheapest now {p} a pack', { p: `$${now.toFixed(2)}` })}` : ''}</p>
        <label className="target-in">{t('Tell me when it is this much or less a pack')}
          <span><b>$</b><input inputMode="decimal" value={val} onChange={(e) => setVal(e.target.value.replace(/[^\d.]/g, ''))} /></span>
        </label>
        <div className="target-quick">
          {now != null && [0.9, 0.8, 0.7].map((f) => {
            const v = Math.max(0.1, Math.floor(now * f * 20) / 20);
            return <button key={f} className="chip sm" onClick={() => setVal(v.toFixed(2))}>${v.toFixed(2)}</button>;
          })}
        </div>
        <button className="fc-btn wide" disabled={!ok} onClick={() => { setTarget(k, num); haptic([10, 40, 10]); play('ding'); onClose(); }}>{t('Save price alert')}</button>
        {current != null && <button className="linkish target-off" onClick={() => { setTarget(k, null); haptic(8); onClose(); }}>{t('Remove price alert')}</button>}
        <p className="small">{t('You will see it in the bell, and on your phone if phone alerts are on.')}</p>
      </div>
    </div>,
    document.body,
  );
}
