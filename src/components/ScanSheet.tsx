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
export default function ScanSheet({ scored, onClose, onOpen, onRescan }: { scored: ScoredNoodle[]; onClose: () => void; onOpen: (p: Pick) => void; onRescan: () => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const [status, setStatus] = useState('Starting camera…');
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
        setStatus('Point at the barcode on the packet');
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
        setStatus('Camera not available. Type the noodle name instead.');
      }
    })();
    return () => { stop = true; zxingControls?.stop(); stream?.getTracks().forEach((t) => t.stop()); };
  }, []);

  useEffect(() => {
    if (!code) return;
    const v = video.current;
    (v?.srcObject as MediaStream | null)?.getTracks().forEach((t) => t.stop());
    setStatus(`Barcode ${code}. Looking it up…`);
    // Remembered on this phone first, then our community list, then Open Food Facts.
    lookupBarcode(code)
      .then((name) => {
        if (!name) { setStatus(`Barcode ${code} isn't in any noodle list yet. Add it below, or type the name.`); setResults([]); return; }
        setFound(name);
        const r = searchPicks(name, scored);
        setResults(r);
        setStatus(r.length ? `Scanned: ${name}` : `Scanned: ${name}. Not in Noodle Ranker yet.`);
      })
      .catch(() => {
        queueScan(code);
        setStatus(t('No signal. Saved this barcode; the app will look it up when you are back online. You can type the name meanwhile.'));
        setResults([]);
      });
  }, [code, scored]);

  const typed = q.trim().length > 1 ? searchPicks(q, scored, 6) : null;
  const list = typed ?? results;

  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet scan" onClick={(e) => e.stopPropagation()}>
        <button className="close" onClick={onClose} aria-label="Close">×</button>
        <h2>Scan a packet</h2>
        {!code && <div className="viewfinder"><video ref={video} playsInline muted /><i /></div>}
        <p className="small">{status}</p>
        {found && <p className="small">Open Food Facts says: <b>{found}</b></p>}
        <input className="search" placeholder="Or type it: shin ramyun, kang shi fu beef…" value={q} onChange={(e) => setQ(e.target.value)} />
        {list && list.length > 0 && (
          <div className="scan-results">
            {list.map((p) => <div key={p.key} className="scan-card"><FlashCard p={p} onOpen={onOpen} /></div>)}
          </div>
        )}
        {community && community.length > 0 && community.map((s) => <SubmissionCard key={s.id} s={s} />)}
        {code && results && !(community && community.length) && (
          adding ? <AddNoodle barcode={code} guess={found ?? undefined} onDone={() => {}} />
            : <button className="fc-btn wide" onClick={() => setAdding(true)}>➕ {t('Not right? Add this noodle')}</button>
        )}
        {code && <button className="chip" onClick={onRescan}>Scan another</button>}
      </div>
    </div>
  );
}
