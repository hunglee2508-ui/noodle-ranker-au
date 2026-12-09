// Barcode lookups that work in a shop with no signal:
// every answer is remembered on the phone, and scans made offline are queued and looked up later.
const CACHE = 'noodle-barcodes-v1', QUEUE = 'noodle-scan-queue-v1';
const read = <T,>(k: string, d: T): T => { try { return JSON.parse(localStorage.getItem(k) ?? '') as T; } catch { return d; } };
const write = (k: string, v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* full */ } };

export const cachedName = (code: string): string | null => read<Record<string, string>>(CACHE, {})[code] ?? null;
export function rememberName(code: string, name: string) {
  const c = read<Record<string, string>>(CACHE, {});
  c[code] = name;
  const keys = Object.keys(c);
  if (keys.length > 300) delete c[keys[0]];
  write(CACHE, c);
}

export interface QueuedScan { code: string; at: number; name?: string | null }
export const queued = () => read<QueuedScan[]>(QUEUE, []);
export const setQueue = (q: QueuedScan[]) => write(QUEUE, q.slice(-30));
export function queueScan(code: string) {
  const q = queued().filter((x) => x.code !== code);
  setQueue([...q, { code, at: Date.now() }]);
}

/** Look a barcode up: our community list first, then Open Food Facts. Throws when offline. */
export async function lookupBarcode(code: string): Promise<string | null> {
  const hit = cachedName(code);
  if (hit) return hit;
  const subs = await fetch(`/api/submissions?barcode=${encodeURIComponent(code)}`).then((r) => (r.ok ? r.json() : []));
  let name: string | null = null;
  if (subs.length) name = `${subs[0].brand} ${subs[0].name}`.trim();
  else {
    const j = await fetch(`https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(code)}.json?fields=product_name,brands`).then((r) => r.json());
    name = `${j?.product?.brands ?? ''} ${j?.product?.product_name ?? ''}`.trim() || null;
  }
  if (name) rememberName(code, name);
  return name;
}

/** Back online: look up everything scanned without signal. Returns the queue with names filled in. */
export async function resolveQueue(): Promise<QueuedScan[]> {
  const q = queued();
  if (!q.length || !navigator.onLine) return q;
  for (const s of q) if (s.name === undefined) { try { s.name = await lookupBarcode(s.code); } catch { break; } }
  setQueue(q);
  return q;
}
