// Shelf prices other people logged in shops (mainly grocers with no online prices).
export interface SeenPrice { k: string; store: string; per: number; at: number; n: number }

let seen: SeenPrice[] = [];
let loading: Promise<void> | null = null;

export const seenPrices = () => seen;

export function loadSeen(): Promise<void> {
  loading ??= fetch('/api/seen').then((r) => (r.ok ? r.json() : [])).then((rows: SeenPrice[]) => { seen = Array.isArray(rows) ? rows : []; }).catch(() => {});
  return loading;
}

export async function shareSeen(p: { key: string; store: string; price: number; count: number }) {
  await fetch('/api/seen', { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify(p) }).catch(() => {});
  const per = p.price / p.count;
  seen = [{ k: p.key, store: p.store, per, at: Date.now(), n: 1 }, ...seen.filter((s) => !(s.k === p.key && s.store === p.store))];
}
