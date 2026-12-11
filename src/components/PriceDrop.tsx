import { useEffect, useRef, useState } from 'react';

/** A deal price that counts down from the usual price once it scrolls into view, with the old price struck out. */
export function PriceDrop({ now, was }: { now: number; was?: number | null }) {
  const drop = was != null && was > now + 0.04 ? was : null;
  const [shown, setShown] = useState(drop ?? now);
  const [done, setDone] = useState(!drop);
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (!drop || !ref.current) return;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { setShown(now); setDone(true); return; }
    let raf = 0;
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      io.disconnect();
      const t0 = performance.now();
      const step = (tm: number) => {
        const k = Math.min(1, Math.max(0, (tm - t0) / 900));
        setShown(drop - (drop - now) * (1 - Math.pow(1 - k, 3)));
        if (k < 1) raf = requestAnimationFrame(step); else setDone(true);
      };
      raf = requestAnimationFrame(step);
    }, { threshold: 0.6 });
    io.observe(ref.current);
    return () => { io.disconnect(); cancelAnimationFrame(raf); };
  }, [drop, now]);
  return (
    // Screen readers (and page snapshots) get the real price straight away; the count-down is only for the eyes.
    <span className="pdrop" ref={ref} role="text" aria-label={drop ? `$${now.toFixed(2)}, was $${drop.toFixed(2)}` : `$${now.toFixed(2)}`}>
      {drop && <s aria-hidden="true">${drop.toFixed(2)}</s>}
      <b aria-hidden="true">${shown.toFixed(2)}</b>
      {drop && done && <i className="pdrop-save" aria-hidden="true">−${(drop - now).toFixed(2)}</i>}
    </span>
  );
}
