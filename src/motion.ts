import { useEffect, useRef, useState } from 'react';
import { haptic } from './haptics';

export const reduceMotion = typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/** Gently rolls a horizontal row of cards one card at a time while it's on screen.
 *  Stops for 6 s whenever the person touches or scrolls it. */
export function useAutoRoll<T extends HTMLElement>(count: number, every = 2800) {
  const ref = useRef<T>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || reduceMotion || count < 3) return;
    let visible = false, paused = false, resume = 0;
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; }, { threshold: 0.4 });
    io.observe(el);
    const pause = () => { paused = true; window.clearTimeout(resume); resume = window.setTimeout(() => { paused = false; }, 6000); };
    el.addEventListener('pointerdown', pause);
    el.addEventListener('wheel', pause, { passive: true });
    el.addEventListener('touchstart', pause, { passive: true });
    // Don't move the row while the page itself is being scrolled: iPhone can drop the page's swipe when it does.
    window.addEventListener('scroll', pause, { passive: true });
    const tick = window.setInterval(() => {
      if (paused || !visible || document.hidden) return;
      const card = el.firstElementChild as HTMLElement | null;
      const gap = parseFloat(getComputedStyle(el).columnGap) || 12;
      const step = card ? card.offsetWidth + gap : 180;
      const atEnd = el.scrollLeft + el.clientWidth >= el.scrollWidth - 4;
      // iOS Safari cancels a smooth scroll that fights scroll-snap, so lift the snap while it glides.
      el.style.scrollSnapType = 'none';
      el.scrollTo({ left: atEnd ? 0 : el.scrollLeft + step, behavior: 'smooth' });
      window.setTimeout(() => { el.style.scrollSnapType = ''; }, 700);
    }, every);
    return () => {
      io.disconnect(); window.clearInterval(tick); window.clearTimeout(resume);
      el.removeEventListener('pointerdown', pause); el.removeEventListener('wheel', pause); el.removeEventListener('touchstart', pause);
      window.removeEventListener('scroll', pause);
    };
  }, [count, every]);
  return ref;
}

const REVEAL = '.row, .best, .shop-list li, .alts li, .me-row, .crave, .home .notw, .pc, .dcard, .pcard, .diary li, .badge, .reel, .breakdown, .kpis > div';
/** Sideways rows: cards there are never revealed. A card off to the side never counts as on screen,
 *  so it stayed nudged down, which made the row scroll up and down and catch the page's swipes on iPhone. */
const SIDEWAYS = '.rail, .roll, .today-rail, .fy-rail, .store-rail, .bowl-rail, .mates-row, .sachets, .chipscroll';

/** Cards slide up and fade in as they scroll into view, a few at a time. */
export function useReveal(root: React.RefObject<HTMLElement>) {
  useEffect(() => {
    const host = root.current;
    if (!host || reduceMotion || !('IntersectionObserver' in window)) return;
    const io = new IntersectionObserver((entries) => {
      let i = 0;
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        const el = e.target as HTMLElement;
        el.style.setProperty('--rv-delay', `${Math.min(i++, 6) * 55}ms`);
        el.classList.add('in');
        io.unobserve(el);
      }
    }, { rootMargin: '0px 0px -6% 0px', threshold: 0.08 });
    const scan = (node: ParentNode) => {
      node.querySelectorAll<HTMLElement>(REVEAL).forEach((el) => {
        if (el.dataset.rv || el.closest(SIDEWAYS)) return;
        el.dataset.rv = '1';
        el.classList.add('rv');
        io.observe(el);
      });
    };
    scan(document);
    const mo = new MutationObserver((muts) => { for (const m of muts) m.addedNodes.forEach((n) => { if (n instanceof HTMLElement) scan(n.parentElement ?? n); }); });
    mo.observe(document.body, { childList: true, subtree: true });
    return () => { io.disconnect(); mo.disconnect(); };
  }, [root]);
}

/** Pull down from the top of the page to refresh, like Instagram. */
export function usePullToRefresh(onRefresh: () => Promise<unknown>) {
  const [pull, setPull] = useState(0);
  const [busy, setBusy] = useState(false);
  const cb = useRef(onRefresh);
  cb.current = onRefresh;
  const busyRef = useRef(false);
  useEffect(() => {
    let startY: number | null = null, dist = 0, wasFull = false;
    const down = (e: TouchEvent) => {
      if (window.scrollY > 0 || busyRef.current || document.querySelector('.sheet-backdrop')) { startY = null; return; }
      startY = e.touches[0].clientY; dist = 0; wasFull = false;
    };
    const move = (e: TouchEvent) => {
      if (startY == null) return;
      dist = Math.max(0, e.touches[0].clientY - startY);
      if (window.scrollY > 0) { startY = null; setPull(0); return; }
      setPull(Math.min(110, dist * 0.5));
      // A light tick the moment the bowl is full.
      const full = dist * 0.5 >= 70;
      if (full !== wasFull) { wasFull = full; if (full) haptic(8); }
    };
    const up = async () => {
      if (startY == null) return;
      startY = null;
      if (dist * 0.5 >= 70) {
        busyRef.current = true; setBusy(true); setPull(70);
        const t0 = Date.now();
        try { await cb.current(); } finally {
          await new Promise((r) => setTimeout(r, Math.max(0, 700 - (Date.now() - t0))));
          busyRef.current = false; setBusy(false); setPull(0);
        }
      } else setPull(0);
    };
    window.addEventListener('touchstart', down, { passive: true });
    window.addEventListener('touchmove', move, { passive: true });
    window.addEventListener('touchend', up);
    return () => { window.removeEventListener('touchstart', down); window.removeEventListener('touchmove', move); window.removeEventListener('touchend', up); };
  }, []);
  return { pull, busy };
}
