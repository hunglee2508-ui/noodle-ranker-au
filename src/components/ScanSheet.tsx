import { AddNoodle, SubmissionCard, useSubmissions } from './Community';
import { lookupBarcode, queueScan } from '../scancache';
import { t } from '../i18n';
import { useEffect, useRef, useState } from 'react';
import type { ScoredNoodle } from '../types';
import { searchPicks, type Pick } from '../picks';
import FlashCard from './FlashCard';

type Detector = { detect: (src: HTMLVideoElement) => Promise<{ rawValue: string }[]> };
declare global { interface Window { BarcodeDetector?: new (o: { formats: string[] }) => Detector } }

/** Point the camera at a noodle packet's barcode; look it up on Open Food Facts and match it to our noodles. */
/** Open Food Facts names are typed by volunteers ("samyang samyang cheese"): drop a repeated word and capitalise. */
function tidyName(s: string) {
  const out: string[] = [];
  for (const w of s.trim().split(/\s+/)) if (!out.length || out[out.length - 1].toLowerCase() !== w.toLowerCase()) out.push(w);
  return out.map((w) => (w === w.toLowerCase() ? w.charAt(0).toUpperCase() + w.slice(1) : w)).join(' ');
}

export default function ScanSheet({ scored, onClose, onOpen, onRescan }: { scored: ScoredNoodle[]; onClose: () => void; onOpen: (p: Pick) => void; onRescan: () => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const [status, setStatus] = useState(() => t('Starting camera…'));
  const [code, setCode] = useState<string | null>(null);
  const [found, setFound] = useState<string | null>(null);
  const [results, setResults] = useState<Pick[] | null>(null);
  const [q, setQ] = useState('');
  const [adding, setAdding] = useState(false);
  const community = useSubmissions(code ?? null);

  useEffect(() => {
    let stream: MediaStream | null = null;
    let stop = false;
    let zxingControls: { stop: () => void } | null = null;
    (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false });
        const v = video.current!;
        v.srcObject = stream;
        await v.play();
        setStatus(t('Point at the barcode on the packet'));
        if (window.BarcodeDetector) {
          const det = new window.BarcodeDetector({ formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e'] });
          while (!stop) {
            const r = await det.detect(v).catch(() => []);
            if (r[0]?.rawValue) { setCode(r[0].rawValue); break; }
            await new Promise((z) => setTimeout(z, 250));
          }
        } else {
          const { BrowserMultiFormatReader } = await import('@zxing/browser');
          const reader = new BrowserMultiFormatReader();
          zxingControls = await reader.decodeFromVideoElement(v, (res) => {
            if (res && !stop) { setCode(res.getText()); zxingControls?.stop(); }
          });
        }
      } catch {
        setStatus(t('Camera not available. Type the noodle name instead.'));
      }
    })();
    return () => { stop = true; zxingControls?.stop(); stream?.getTracks().forEach((tr) => tr.stop()); };
  }, []);

  useEffect(() => {
    if (!code) return;
    const v = video.current;
    (v?.srcObject as MediaStream | null)?.getTracks().forEach((tr) => tr.stop());
    setStatus(t('Barcode {x}. Looking it up…', { x: code }));
    // Remembered on this phone first, then our community list, then Open Food Facts.
    lookupBarcode(code)
      .then((raw) => {
        const name = raw && tidyName(raw);
        if (!name) { setStatus(t("Barcode {x} isn't in any noodle list yet. Add it below, or type the name.", { x: code })); setResults([]); return; }
        setFound(name);
        const r = searchPicks(name, scored);
        setResults(r);
        setStatus(r.length ? t('Scanned: {x}', { x: name }) : t('Scanned: {x}. Not in Noodle Ranker yet.', { x: name }));
      })
      .catch(() => {
        queueScan(code);
        setStatus(t('No signal. Saved this barcode; the app will look it up when you are back online. You can type the name meanwhile.'));
        setResults([]);
      });
  }, [code, scored]);

  // A barcode typed by hand (8 to 14 digits) is looked up just like a scanned one.
  useEffect(() => {
    const digits = q.replace(/\s/g, '');
    if (/^\d{8,14}$/.test(digits) && digits !== code) { setFound(null); setResults(null); setAdding(false); setCode(digits); setQ(''); }
  }, [q, code]);

  const typed = q.trim().length > 1 && !/^\d+$/.test(q.trim()) ? searchPicks(q, scored, 6) : null;
  const list = typed ?? results;
  // Nothing matched what was scanned or typed: offer to add it.
  const notFound = typed ? typed.length === 0 : !!code && !!results && results.length === 0 && !(community && community.length);

  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet scan" onClick={(e) => e.stopPropagation()}>
        <button className="close" onClick={onClose} aria-label={t('Close')}>×</button>
        <h2>{t('Scan a packet')}</h2>
        {!code && <div className="viewfinder"><video ref={video} playsInline muted /><i /></div>}
        <p className="small">{status}</p>
        {found && <p className="small">{t('Open Food Facts says:')} <b>{found}</b></p>}
        <input className="search" placeholder={t('Or type a name or barcode number')} inputMode="search" value={q} onChange={(e) => setQ(e.target.value)} />
        {list && list.length > 0 && (
          <div className="scan-results">
            {list.map((p) => <div key={p.key} className="scan-card"><FlashCard p={p} onOpen={onOpen} /></div>)}
          </div>
        )}
        {community && community.length > 0 && community.map((s) => <SubmissionCard key={s.id} s={s} />)}
        {(notFound || (code && results && !(community && community.length))) && (
          adding ? <AddNoodle barcode={code} guess={typed ? q.trim() : found ?? undefined} onDone={() => {}} />
            : notFound
              ? <div className="scan-missing"><p className="small"><b>{t('Not found.')}</b> {t('Add it so the next person who scans it sees it.')}</p><button className="fc-btn wide" onClick={() => setAdding(true)}>➕ {t('Add it')}</button></div>
              : <button className="fc-btn wide" onClick={() => setAdding(true)}>➕ {t('Not right? Add this noodle')}</button>
        )}
        {code && <button className="chip" onClick={onRescan}>{t('Scan another')}</button>}
      </div>
    </div>
  );
}
