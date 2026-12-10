import { useEffect, useRef, useState } from 'react';
import qrcode from 'qrcode-generator';
import { t } from '../i18n';
import { useMe } from '../me';

interface Person { id: string; name: string; handle: string | null; rated: number; following: number | null }

async function call<T>(url: string, init?: RequestInit): Promise<{ ok: boolean; data: T & { error?: string } }> {
  try {
    const r = await fetch(url, { credentials: 'same-origin', headers: { 'content-type': 'application/json' }, ...init });
    return { ok: r.ok, data: await r.json().catch(() => ({})) };
  } catch { return { ok: false, data: { error: t('No connection. Try again.') } as T & { error?: string } }; }
}

/** QR code as an SVG path, so it stays sharp at any size. */
function QrSvg({ text }: { text: string }) {
  const q = qrcode(0, 'M');
  q.addData(text); q.make();
  const n = q.getModuleCount();
  let d = '';
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) d += `M${c} ${r}h1v1h-1z`;
  return (
    <svg className="qr-svg" viewBox={`-2 -2 ${n + 4} ${n + 4}`} role="img" aria-label={t('QR code')}>
      <rect x="-2" y="-2" width={n + 4} height={n + 4} fill="#fff" />
      <path d={d} fill="#1B1A55" />
    </svg>
  );
}

/** Pull a profile id out of a scanned QR (our /u/<id> links). */
function profileFrom(text: string) {
  try {
    const u = new URL(text);
    const m = u.pathname.match(/^\/u\/([A-Za-z0-9_-]{6,40})/);
    return m && (u.host === location.host || /noodle-ranker/.test(u.host)) ? m[1] : null;
  } catch { return null; }
}

type QrDetector = new (o: { formats: string[] }) => { detect: (v: HTMLVideoElement) => Promise<{ rawValue: string }[]> };

function ScanQrSheet({ onClose, onFound }: { onClose: () => void; onFound: (id: string) => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const [status, setStatus] = useState(t('Starting camera…'));
  const found = useRef(onFound); found.current = onFound;
  useEffect(() => {
    let stream: MediaStream | null = null, stop = false;
    let controls: { stop: () => void } | null = null;
    const got = (text: string) => {
      const id = profileFrom(text);
      if (id) { stop = true; controls?.stop(); navigator.vibrate?.([10, 40, 10]); found.current(id); }
      else setStatus(t("That QR isn't a Noodle Ranker profile. Try your friend's code from Me › Friends."));
    };
    (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false });
        const v = video.current!;
        v.srcObject = stream; await v.play();
        setStatus(t("Point at your friend's QR code"));
        const BD = (window as unknown as { BarcodeDetector?: QrDetector }).BarcodeDetector;
        if (BD) {
          const det = new BD({ formats: ['qr_code'] });
          while (!stop) {
            const r = await det.detect(v).catch(() => []);
            if (r[0]?.rawValue) got(r[0].rawValue);
            await new Promise((z) => setTimeout(z, 250));
          }
        } else {
          const { BrowserQRCodeReader } = await import('@zxing/browser');
          controls = await new BrowserQRCodeReader().decodeFromVideoElement(v, (res) => { if (res && !stop) got(res.getText()); });
        }
      } catch { setStatus(t('Camera not available. Ask your friend for their link or @username instead.')); }
    })();
    return () => { stop = true; controls?.stop(); stream?.getTracks().forEach((tr) => tr.stop()); };
  }, []);
  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet qr-sheet" role="dialog" aria-label={t("Scan a friend's QR")} onClick={(e) => e.stopPropagation()}>
        <button className="close" onClick={onClose} aria-label={t('Close')}>×</button>
        <h2>📷 {t("Scan a friend's QR")}</h2>
        <div className="qr-cam"><video ref={video} playsInline muted /><i aria-hidden="true" /></div>
        <p className="small center">{status}</p>
      </div>
    </div>
  );
}

function MyQrSheet({ onClose, handle }: { onClose: () => void; handle: string | null }) {
  const me = useMe();
  const url = `${location.origin}/u/${me.user!.id}`;
  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet qr-sheet" role="dialog" aria-label={t('My QR code')} onClick={(e) => e.stopPropagation()}>
        <button className="close" onClick={onClose} aria-label={t('Close')}>×</button>
        <h2>📱 {t('My QR code')}</h2>
        <p className="small">{t('Your friend scans this in Me › Friends › Scan QR, or with their phone camera.')}</p>
        <div className="qr-card">
          <QrSvg text={url} />
          <b>{me.user!.name}</b>
          {handle && <span>@{handle}</span>}
        </div>
      </div>
    </div>
  );
}

/** Find people by name or @username, set your own username, and swap QR codes in person. */
export function FindFriends({ onOpen }: { onOpen: (id: string) => void }) {
  const me = useMe();
  const [handle, setHandle] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const [editing, setEditing] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [q, setQ] = useState('');
  const [people, setPeople] = useState<Person[] | null>(null);
  const [sheet, setSheet] = useState<'mine' | 'scan' | null>(null);

  useEffect(() => {
    if (!me.user) return;
    call<{ handle: string | null; suggestion?: string }>('/api/people').then((r) => {
      if (!r.ok) return;
      setHandle(r.data.handle);
      if (!r.data.handle) { setDraft(r.data.suggestion ?? ''); setEditing(true); }
    });
  }, [me.user?.id]);

  useEffect(() => {
    const s = q.trim();
    if (s.replace(/^@/, '').length < 2) { setPeople(null); return; }
    const id = window.setTimeout(() => {
      call<{ people: Person[] }>(`/api/people?q=${encodeURIComponent(s)}`).then((r) => setPeople(r.ok ? r.data.people : []));
    }, 300);
    return () => window.clearTimeout(id);
  }, [q]);

  const save = async () => {
    setMsg(null);
    const r = await call<{ handle: string }>('/api/people', { method: 'POST', body: JSON.stringify({ handle: draft }) });
    if (r.ok) { setHandle(r.data.handle); setEditing(false); navigator.vibrate?.(8); } else setMsg(r.data.error ? t(r.data.error) : t('Could not save. Try again.'));
  };
  const follow = async (p: Person) => {
    const on = !p.following;
    setPeople((list) => list && list.map((x) => (x.id === p.id ? { ...x, following: on ? 1 : null } : x)));
    navigator.vibrate?.(8);
    await call('/api/social', { method: 'POST', body: JSON.stringify({ id: p.id, follow: on }) });
  };

  if (!me.user) return null;
  return (
    <div className="find-friends">
      {editing ? (
        <form className="handle-form" onSubmit={(e) => { e.preventDefault(); save(); }}>
          <label htmlFor="handle-in">{t('Pick a username so friends can find you')}</label>
          <div className="handle-row">
            <span aria-hidden="true">@</span>
            <input id="handle-in" value={draft} maxLength={20} autoCapitalize="none" autoCorrect="off" spellCheck={false}
              onChange={(e) => setDraft(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ''))} />
            <button className="fc-btn" type="submit" disabled={draft.length < 3}>{t('Save')}</button>
          </div>
          {msg && <small className="pc-err">{msg}</small>}
        </form>
      ) : handle && (
        <p className="handle-line">{t('Your username')}: <b>@{handle}</b> <button className="linkish" onClick={() => { setDraft(handle); setEditing(true); }}>{t('Change')}</button></p>
      )}

      <div className="chip-wrap">
        <button className="chip sm" onClick={() => setSheet('mine')}>📱 {t('My QR')}</button>
        <button className="chip sm" onClick={() => setSheet('scan')}>📷 {t('Scan QR')}</button>
      </div>

      <input className="people-search" type="search" value={q} onChange={(e) => setQ(e.target.value)}
        placeholder={t('Find friends by name or @username')} aria-label={t('Find friends by name or @username')} />
      {people && (
        people.length ? (
          <ul className="people">
            {people.map((p) => (
              <li key={p.id}>
                <button className="people-main" onClick={() => onOpen(p.id)}>
                  <span className="acct-avatar sm" aria-hidden="true">{p.name.slice(0, 1).toUpperCase()}</span>
                  <span><b>{p.name}</b><small>{p.handle ? `@${p.handle} · ` : ''}{t('{n} rated', { n: p.rated })}</small></span>
                </button>
                <button className={`chip sm ${p.following ? 'on' : ''}`} onClick={() => follow(p)}>{p.following ? `✓ ${t('Following')}` : t('Follow')}</button>
              </li>
            ))}
          </ul>
        ) : <p className="small">{t('No one by that name yet. Send them your link or QR instead.')}</p>
      )}

      {sheet === 'mine' && <MyQrSheet handle={handle} onClose={() => setSheet(null)} />}
      {sheet === 'scan' && <ScanQrSheet onClose={() => setSheet(null)} onFound={(id) => { setSheet(null); onOpen(id); }} />}
    </div>
  );
}
