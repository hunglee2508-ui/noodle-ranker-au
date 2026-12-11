import { t } from '../i18n';
import { memo, useEffect, useRef, useState, type ReactNode } from 'react';
import { haptic } from '../haptics';
import { play } from '../sound';

/** One card's content. Memoised so the drum can move every frame without re-rendering the cards. */
const Face = memo(function Face({ item, i, render }: { item: unknown; i: number; render: (item: never, i: number) => ReactNode }) {
  return <>{render(item as never, i)}</>;
});

const reduceMotion = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/**
 * Flash cards on a rolling drum. Drag sideways and the cards roll round with your finger,
 * clicking (haptic tick) as each one passes the front; let go and it glides to the nearest card,
 * further if you flicked. Rolls on its own every few seconds while on screen; touching pauses it.
 */
export default function CardDeck<T>({
  items, render, keyOf, interval = 5200, label,
}: {
  items: T[];
  render: (item: T, i: number) => ReactNode;
  keyOf: (item: T) => string;
  interval?: number;
  label?: string;
  /** Kept for callers; the drum has no swipe-to-decide. */
  onSwipe?: (dir: 'right' | 'left', item: T) => void;
  stamps?: [string, string];
}) {
  const n = items.length;
  const [pos, setPos] = useState(0); // continuous position; the front card is round(pos)
  const posRef = useRef(0);
  const box = useRef<HTMLDivElement>(null);
  const visible = useRef(false);
  const pausedUntil = useRef(0);
  const drag = useRef<{ x: number; p: number; t: number; lastX: number; lastT: number; v: number } | null>(null);
  const moved = useRef(false);
  const dragEndAt = useRef(0); // when the last real drag let go; only the click straight after it is swallowed
  const anim = useRef(0);
  const lastTick = useRef(0);

  const set = (p: number) => {
    posRef.current = p;
    const r = Math.round(p);
    if (r !== lastTick.current) { lastTick.current = r; haptic(6); play('tick'); }
    setPos(p);
  };

  useEffect(() => { cancelAnimationFrame(anim.current); posRef.current = 0; lastTick.current = 0; setPos(0); pausedUntil.current = 0; }, [items]);

  /** Glide to a card position. A gentle ease-in-out for the auto roll, ease-out after a drag or tap. */
  const glideTo = (target: number, ms = 560, soft = false) => {
    cancelAnimationFrame(anim.current);
    if (reduceMotion) { set(target); return; }
    const from = posRef.current, t0 = performance.now();
    const step = (now: number) => {
      const k = Math.min(1, Math.max(0, (now - t0) / ms));
      const e = soft ? (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2) : 1 - Math.pow(1 - k, 3);
      set(from + (target - from) * e);
      if (k < 1) anim.current = requestAnimationFrame(step);
    };
    anim.current = requestAnimationFrame(step);
  };
  const pause = () => { pausedUntil.current = Date.now() + 8000; };

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => { visible.current = e.isIntersecting; }, { threshold: 0.15 });
    io.observe(el);
    if (reduceMotion || n < 2) return () => io.disconnect();
    const timer = window.setInterval(() => {
      if (visible.current && !document.hidden && Date.now() > pausedUntil.current && !drag.current) glideTo(Math.round(posRef.current) + 1, 1100, true);
    }, interval);
    return () => { io.disconnect(); window.clearInterval(timer); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [n, interval, items]);

  if (!n) return null;

  const width = () => box.current?.offsetWidth ?? 320;
  const onDown = (e: React.PointerEvent) => {
    cancelAnimationFrame(anim.current);
    drag.current = { x: e.clientX, p: posRef.current, t: performance.now(), lastX: e.clientX, lastT: performance.now(), v: 0 };
    moved.current = false; pause();
  };
  const onMove = (e: React.PointerEvent) => {
    const d = drag.current; if (!d) return;
    const dx = e.clientX - d.x;
    if (Math.abs(dx) > 8) moved.current = true;
    const now = performance.now();
    d.v = (e.clientX - d.lastX) / Math.max(1, now - d.lastT); d.lastX = e.clientX; d.lastT = now;
    set(d.p - dx / (width() * 0.9));
  };
  const onUp = () => {
    const d = drag.current; if (!d) return;
    drag.current = null;
    if (moved.current) { dragEndAt.current = performance.now(); moved.current = false; }
    // A flick carries on a few cards; a slow drag settles on the nearest one.
    const carry = Math.max(-2, Math.min(2, -d.v * 1.1));
    glideTo(Math.round(posRef.current + carry), Math.abs(carry) > 1 ? 900 : 520);
  };
  // A drag shouldn't also count as a tap on the card. Only the click that comes right as the drag
  // lets go is dropped: a stale flag used to eat the next tap on a card's button (double tap on iPhone).
  const onClickCapture = (e: React.MouseEvent) => {
    if (moved.current || performance.now() - dragEndAt.current < 350) { e.stopPropagation(); e.preventDefault(); }
  };
  // Any touch on the cards, buttons included, holds the auto roll so the card doesn't slide away under the finger.
  const onDownCapture = () => pause();

  const front = Math.round(pos);
  const idx = ((front % n) + n) % n;
  const span = Math.min(2, Math.floor((n - 1) / 2));
  const cards = [];
  for (let k = -span; k <= span; k++) {
    const slot = front + k;
    const o = slot - pos; // -1..1 around the front
    const item = items[((slot % n) + n) % n];
    const a = Math.abs(o);
    cards.push({
      key: `${keyOf(item)}:${slot}`, item, slot, front: k === 0,
      style: {
        transform: `translateX(${o * 80}%) translateZ(${-a * 160}px) rotateY(${-o * 30}deg) scale(${1 - Math.min(a, 1.5) * 0.14})`,
        opacity: a > 1.6 ? 0 : Math.max(0, 1 - a * 0.6),
        zIndex: 20 - Math.round(a * 10),
        filter: a > 0.4 ? `brightness(${1 - Math.min(0.25, a * 0.15)})` : undefined,
      } as React.CSSProperties,
    });
  }

  return (
    <div className="deck-wrap" aria-roledescription="carousel" aria-label={label}>
      <div
        className="deck drum"
        ref={box}
        onPointerDown={onDown} onPointerDownCapture={onDownCapture} onClickCapture={onClickCapture}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
        onPointerLeave={onUp}
      >
        {cards.map((c) => (
          <div key={c.key} className={`deck-card ${c.front ? 'front' : ''}`} style={c.style} aria-hidden={!c.front}>
            <Face item={c.item} i={((c.slot % n) + n) % n} render={render as (item: never, i: number) => ReactNode} />
          </div>
        ))}
      </div>
      {n > 1 && (
        <div className="deck-nav">
          <button aria-label={t('Previous')} onClick={() => { pause(); glideTo(Math.round(posRef.current) - 1); }}>‹</button>
          <span>{idx + 1} / {n}</span>
          <button aria-label={t('Next')} onClick={() => { pause(); glideTo(Math.round(posRef.current) + 1); }}>›</button>
        </div>
      )}
    </div>
  );
}
