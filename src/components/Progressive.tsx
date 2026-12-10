import { startTransition, useEffect, useState, type ReactNode } from 'react';

/**
 * Long lists: paint the first rows straight away, then the rest in small batches in the
 * background, so opening a tab or changing a filter never freezes the screen.
 */
export function Progressive<T>({ items, first = 16, step = 24, children }: { items: T[]; first?: number; step?: number; children: (x: T, i: number) => ReactNode }) {
  const [n, setN] = useState(first);
  useEffect(() => {
    if (n >= items.length) return;
    let t = 0;
    const raf = requestAnimationFrame(() => { t = window.setTimeout(() => startTransition(() => setN((x) => Math.min(items.length, x + step))), 50); });
    return () => { cancelAnimationFrame(raf); window.clearTimeout(t); };
  }, [items.length, n]);
  return <>{items.slice(0, n).map(children)}</>;
}
