import { t } from '../i18n';
import { useEffect, useRef, useState, type ReactNode } from 'react';

const reduceMotion = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/**
 * A stack of flash cards. The front card slides off to the right and the next one rolls in,
 * on its own every few seconds while on screen. Swipe or use the arrows to flip yourself;
 * touching it pauses the auto-roll for a while.
 */
export default function CardDeck<T>({
  items, render, keyOf, interval = 3400, label, onSwipe, stamps,
}: {
  items: T[];
  /** Called when the front card is swiped away (not on arrow taps or auto-roll). */
  onSwipe?: (dir: 'right' | 'left', item: T) => void;
  /** Words stamped on the card while dragging: [right, left]. */
  stamps?: [string, string];
  render: (item: T, i: number) => ReactNode;
  keyOf: (item: T) => string;
  interval?: number;
  label?: string;
}) {
  const [i, setI] = useState(0);
  const [leaving, setLeaving] = useState<null | 'right' | 'left'>(null);
  const [drag, setDrag] = useState(0);
  const moved = useRef(false);
  const box = useRef<HTMLDivElement>(null);
  const visible = useRef(false);
  const pausedUntil = useRef(0);
  const start = useRef<number | null>(null);
  const n = items.length;

  useEffect(() => { setI(0); pausedUntil.current = 0; }, [items]);

  const go = (dir: 'right' | 'left') => {
    if (n < 2 || leaving) return;
    if (reduceMotion) { setI((x) => (x + (dir === 'right' ? 1 : n - 1)) % n); return; }
    setLeaving(dir);
    window.setTimeout(() => {
      setI((x) => (x + (dir === 'right' ? 1 : n - 1)) % n);
      setLeaving(null);
      setDrag(0);
    }, 380);
  };
  const pause = () => { pausedUntil.current = Date.now() + 8000; };

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => { visible.current = e.isIntersecting; }, { threshold: 0.15 });
    io.observe(el);
    if (reduceMotion || n < 2) return () => io.disconnect();
    const timer = window.setInterval(() => {
      if (visible.current && !document.hidden && Date.now() > pausedUntil.current && start.current == null) go('right');
    }, interval);
    return () => { io.disconnect(); window.clearInterval(timer); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [n, interval, items]);

  if (!n) return null;

  const onDown = (e: React.PointerEvent) => { start.current = e.clientX; moved.current = false; pause(); };
  const onMove = (e: React.PointerEvent) => { if (start.current != null) { const dx = e.clientX - start.current; if (Math.abs(dx) > 8) moved.current = true; setDrag(dx); } };
  // A swipe shouldn't also count as a tap on the card.
  const onClickCapture = (e: React.MouseEvent) => { if (moved.current) { e.stopPropagation(); e.preventDefault(); moved.current = false; } };
  const onUp = () => {
    if (start.current == null) return;
    start.current = null;
    if (drag > 70) { onSwipe?.('right', items[i]); go('right'); }
    else if (drag < -70) { onSwipe?.('left', items[i]); go('left'); }
    else setDrag(0);
  };

  const stack = [0, 1, 2].filter((k) => k < n).map((k) => items[(i + k) % n]);

  return (
    <div className="deck-wrap" aria-roledescription="carousel" aria-label={label}>
      <div
        className="deck"
        ref={box}
        onPointerDown={onDown} onClickCapture={onClickCapture}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
        onPointerLeave={onUp}
      >
        {stack.slice().reverse().map((item, revIdx) => {
          const depth = stack.length - 1 - revIdx; // 0 = front
          const isFront = depth === 0;
          let transform = `translate(${depth * 10}px, ${depth * 10}px) scale(${1 - depth * 0.05}) rotate(${depth * 1.5}deg)`;
          let opacity = 1 - depth * 0.18;
          if (isFront && leaving) {
            transform = `translateX(${leaving === 'right' ? 115 : -115}%) rotate(${leaving === 'right' ? 14 : -14}deg)`;
            opacity = 0;
          } else if (isFront && drag) {
            transform = `translateX(${drag}px) rotate(${drag / 25}deg)`;
          } else if (leaving && depth === 1) {
            transform = 'translate(0,0) scale(1) rotate(0deg)';
            opacity = 1;
          }
          return (
            <div
              key={keyOf(item) + ':' + depth}
              className={`deck-card ${isFront ? 'front' : ''}`}
              style={{ transform, opacity, zIndex: 10 - depth, transition: drag && isFront ? 'none' : undefined }}
              aria-hidden={!isFront}
            >
              {render(item, (i + depth) % n)}
              {isFront && stamps && drag > 12 && <span className="stamp yum" style={{ opacity: Math.min(1, drag / 90) }}>{stamps[0]}</span>}
              {isFront && stamps && drag < -12 && <span className="stamp nah" style={{ opacity: Math.min(1, -drag / 90) }}>{stamps[1]}</span>}
            </div>
          );
        })}
      </div>
      {n > 1 && (
        <div className="deck-nav">
          <button aria-label={t('Previous')} onClick={() => { pause(); go('left'); }}>‹</button>
          <span>{i + 1} / {n}</span>
          <button aria-label={t('Next')} onClick={() => { pause(); go('right'); }}>›</button>
        </div>
      )}
    </div>
  );
}
