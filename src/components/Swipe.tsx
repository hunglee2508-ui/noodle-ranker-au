import { useRef, useSyncExternalStore, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { haptic } from '../haptics';
import { t } from '../i18n';
import { reduceMotion } from '../motion';

/* ---------- Undo toast: one at a time, gone after 5 s ---------- */
type UndoState = { id: number; text: string; undo: () => void } | null;
let undoState: UndoState = null;
let undoTimer = 0;
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());

/** Shows "Removed · Undo" at the bottom. Tapping Undo runs `undo`. */
export function showUndo(text: string, undo: () => void) {
  window.clearTimeout(undoTimer);
  undoState = { id: Date.now(), text, undo };
  emit();
  undoTimer = window.setTimeout(() => { undoState = null; emit(); }, 5000);
}

export function UndoToast() {
  const s = useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => undoState);
  if (!s) return null;
  return createPortal(
    <div key={s.id} className="undo-toast" role="status">
      <span>{s.text}</span>
      <button onClick={() => { window.clearTimeout(undoTimer); undoState = null; emit(); s.undo(); haptic(8); }}>{t('Undo')}</button>
    </div>,
    document.body,
  );
}

/**
 * A list row you can swipe left to remove, like iOS Mail.
 * Only a clear sideways swipe counts: up and down always scroll the page (touch-action: pan-y),
 * so it never catches a scroll. A short swipe springs back; past about a third it slides away.
 */
export function SwipeRow({ onRemove, className, children, onClick, label }: {
  onRemove: () => void; className: string; children: ReactNode; onClick?: () => void; label?: string;
}) {
  const wrap = useRef<HTMLLIElement>(null);
  const fg = useRef<HTMLDivElement>(null);
  const g = useRef({ id: -1, sx: 0, sy: 0, t0: 0, dx: 0, mode: 'idle' as 'idle' | 'drag' | 'scroll', armed: false, ate: false });

  const setX = (x: number, anim: boolean) => {
    const el = fg.current; if (!el) return;
    el.style.transition = anim ? 'transform .22s cubic-bezier(.2,.9,.3,1)' : 'none';
    el.style.transform = x ? `translateX(${x}px)` : '';
    wrap.current?.style.setProperty('--sw', `${Math.min(1, -x / 90)}`);
  };

  const remove = () => {
    const w = wrap.current, el = fg.current;
    haptic(12);
    if (!w || !el || reduceMotion) { onRemove(); return; }
    el.style.transition = 'transform .18s ease-in';
    el.style.transform = 'translateX(-110%)';
    window.setTimeout(() => {
      w.style.height = `${w.offsetHeight}px`;
      w.style.overflow = 'hidden';
      requestAnimationFrame(() => { w.style.transition = 'height .18s ease, opacity .18s ease'; w.style.height = '0px'; w.style.opacity = '0'; });
      window.setTimeout(onRemove, 190);
    }, 170);
  };

  const down = (e: React.PointerEvent) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    g.current = { id: e.pointerId, sx: e.clientX, sy: e.clientY, t0: performance.now(), dx: 0, mode: 'idle', armed: false, ate: false };
  };
  const move = (e: React.PointerEvent) => {
    const s = g.current;
    if (e.pointerId !== s.id || s.mode === 'scroll') return;
    const dx = e.clientX - s.sx, dy = e.clientY - s.sy;
    if (s.mode === 'idle') {
      if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) { s.mode = 'scroll'; return; }
      // Sideways and mostly flat, and to the left: that's a swipe.
      if (dx < -12 && Math.abs(dx) > Math.abs(dy) * 1.6) {
        s.mode = 'drag';
        try { (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); } catch { /* */ }
      } else return;
    }
    const w = wrap.current?.offsetWidth ?? 320;
    let x = Math.min(0, dx);
    if (x < -w * 0.6) x = -w * 0.6 + (x + w * 0.6) * 0.3; // a little resistance near the end
    s.dx = x;
    const armed = -x > Math.min(130, w * 0.35);
    if (armed !== s.armed) { s.armed = armed; wrap.current?.classList.toggle('armed', armed); if (armed) haptic(8); }
    setX(x, false);
  };
  const up = (e: React.PointerEvent) => {
    const s = g.current;
    if (e.pointerId !== s.id) return;
    s.id = -1;
    if (s.mode !== 'drag') return;
    s.ate = true; // the click that follows the swipe shouldn't open the noodle
    const fast = s.dx < -50 && s.dx / Math.max(1, performance.now() - s.t0) < -0.6;
    if (s.armed || fast) remove();
    else { wrap.current?.classList.remove('armed'); setX(0, true); }
  };
  const cancel = (e: React.PointerEvent) => {
    if (e.pointerId !== g.current.id) return;
    g.current.id = -1;
    if (g.current.mode === 'drag') { wrap.current?.classList.remove('armed'); setX(0, true); }
  };

  return (
    <li ref={wrap} className="swipe-wrap" onClickCapture={(e) => { if (g.current.ate) { g.current.ate = false; e.stopPropagation(); e.preventDefault(); } }}>
      <div className="swipe-bg" aria-hidden="true"><span>🗑</span><b>{label ?? t('Remove')}</b></div>
      <div ref={fg} className={`swipe-fg ${className}`} onClick={onClick}
        onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={cancel}>
        {children}
      </div>
    </li>
  );
}

/* ---------- Remove with Undo: used by swipes and by the × / 🗑 buttons ---------- */
type MeLike = {
  favs: string[]; list: string[]; qty?: Record<string, number>; got?: string[];
  toggleFav: (k: string) => void; setQty: (k: string, n: number) => void;
  restoreFav: (k: string, i: number) => void; restoreListItem: (k: string, i: number, q: number | undefined, got: boolean) => void;
};

export function removeSaved(me: MeLike, k: string) {
  const i = me.favs.indexOf(k);
  if (i < 0) return;
  me.toggleFav(k);
  showUndo(t('Removed from saved'), () => me.restoreFav(k, i));
}

export function removeFromList(me: MeLike, k: string) {
  const i = me.list.indexOf(k);
  if (i < 0) return;
  const q = me.qty?.[k], got = (me.got ?? []).includes(k);
  me.setQty(k, 0);
  showUndo(t('Removed from your list'), () => me.restoreListItem(k, i, q, got));
}
