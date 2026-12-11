import { useEffect, useRef, useState, type RefObject } from 'react';

/**
 * A sideways row that always shows whole cards: card width is worked out from the row's width so a
 * whole number of cards fit (never one cut in half at the edge), and a thin bar under the row shows
 * there's more to swipe and where you are. No auto-scroll, so it never fights a finger.
 */
export function useFitRail<T extends HTMLElement>(minCard: number, gap = 10, watch?: unknown): { ref: RefObject<T>; bar: { w: number; x: number } | null } {
  const ref = useRef<T>(null);
  const [bar, setBar] = useState<{ w: number; x: number } | null>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const fit = () => {
      const cs = getComputedStyle(el);
      // The right gutter matches the left one (the CSS moves it to an end spacer, so read the left).
      const inner = el.clientWidth - 2 * parseFloat(cs.paddingLeft);
      if (inner <= 0) return;
      const k = Math.max(2, Math.floor((inner + gap) / (minCard + gap)));
      el.style.setProperty('--fit-w', `${Math.floor((inner - gap * (k - 1)) / k)}px`);
    };
    const track = () => {
      const max = el.scrollWidth - el.clientWidth;
      if (max <= 2) { setBar(null); return; }
      const w = el.clientWidth / el.scrollWidth;
      setBar({ w, x: (el.scrollLeft / max) * (1 - w) });
    };
    const all = () => { fit(); requestAnimationFrame(track); };
    all();
    el.addEventListener('scroll', track, { passive: true });
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(all) : null;
    ro?.observe(el);
    window.addEventListener('resize', all);
    return () => { el.removeEventListener('scroll', track); ro?.disconnect(); window.removeEventListener('resize', all); };
  }, [minCard, gap, watch]);
  return { ref, bar };
}

/** The thin "more this way" bar that sits under a sideways row. */
export function RailBar({ bar }: { bar: { w: number; x: number } | null }) {
  if (!bar) return null;
  return (
    <div className="railbar" aria-hidden="true">
      <i style={{ width: `${bar.w * 100}%`, left: `${bar.x * 100}%` }} />
    </div>
  );
}
