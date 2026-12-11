import { hapticsOn, TAPPABLE } from './haptics';

/**
 * iPhone haptics. Safari has no vibration API, and from iOS 26.5 it only plays the switch "tick"
 * when a finger really lands on a switch: toggling one from code is ignored. So on iPhone we lay
 * an invisible switch over buttons, chips, tabs and cards. The finger taps the switch (tick) and
 * the click carries on up to the button as usual.
 *
 * Catch: a switch under the finger keeps the touch for itself, so Safari won't scroll if the
 * swipe started on it, and lifting the finger would count as a tap. So when a touch that started
 * on a switch moves, we hide that switch at once (no tap, no tick) and scroll the row or the page
 * ourselves, with a fling and snapping like the real thing.
 * Left out: links (a switch would stop them opening), submit buttons, big rows and the card face
 * on the rolling cards. Those still get the code tick on iOS up to 26.4.
 */
const armed = new WeakMap<Element, HTMLInputElement>();
const rejected = new WeakSet<Element>();

function reject(el: Element) { rejected.add(el); }

function arm(el: Element) {
  if (!(el instanceof HTMLElement) || rejected.has(el)) return;
  const have = armed.get(el);
  if (have && have.parentElement === el) return;
  if ((el as HTMLButtonElement).disabled) return; // may be enabled later
  if (el.matches('a[href], input, select, textarea, label') || el.closest('[data-nohx], [data-haptic], .leaflet-container')) return reject(el);
  if (el instanceof HTMLButtonElement && el.type === 'submit' && el.form) return reject(el);
  if (el.querySelector('button, a[href], input, select, textarea, [role=button]')) return reject(el);
  // The card face on the rolling cards has its own drag; its small buttons still get one.
  if (el.closest('.deck') && !el.matches('button, .fc-heart')) return reject(el);
  const r = el.getBoundingClientRect();
  if (!r.width || !r.height) return; // not laid out yet, look again later
  // Big rows are where people start scrolling: leave them native.
  if (r.height > 160 || (r.width > window.innerWidth * 0.7 && r.height > 64)) return reject(el);
  const sw = document.createElement('input');
  sw.type = 'checkbox';
  sw.setAttribute('switch', '');
  sw.className = 'hx';
  sw.tabIndex = -1;
  sw.setAttribute('aria-hidden', 'true');
  if (getComputedStyle(el).position === 'static') el.style.position = 'relative';
  el.appendChild(sw);
  armed.set(el, sw);
}

/* ---------- Scrolling for swipes that start on a switch ---------- */

type Axis = 'x' | 'y';
type Drag = {
  sw: HTMLElement; x0: number; y0: number; axis: Axis | null;
  box: HTMLElement | null; start: number; snap: boolean; samples: { t: number; d: number }[];
};
let drag: Drag | null = null;
let flingRaf = 0;
let flingEnd: (() => void) | null = null;
let swallowUntil = 0;

function scroller(from: HTMLElement, axis: Axis): HTMLElement | null {
  for (let a = from.parentElement; a && a !== document.body && a !== document.documentElement; a = a.parentElement) {
    const cs = getComputedStyle(a);
    const ov = axis === 'x' ? cs.overflowX : cs.overflowY;
    // A row that scrolls sideways never takes an up-down swipe: that goes to the page, or the page sticks.
    if (axis === 'y' && a.scrollWidth > a.clientWidth + 1) continue;
    if ((ov === 'auto' || ov === 'scroll') && (axis === 'x' ? a.scrollWidth > a.clientWidth + 1 : a.scrollHeight > a.clientHeight + 1)) return a;
  }
  return axis === 'y' ? (document.scrollingElement as HTMLElement | null) : null;
}
const getPos = (el: HTMLElement, ax: Axis) => (ax === 'x' ? el.scrollLeft : el.scrollTop);
const setPos = (el: HTMLElement, ax: Axis, v: number) => { if (ax === 'x') el.scrollLeft = v; else el.scrollTop = v; };
const maxPos = (el: HTMLElement, ax: Axis) => Math.max(0, ax === 'x' ? el.scrollWidth - el.clientWidth : el.scrollHeight - el.clientHeight);
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

/** Snap points of a sideways row with scroll-snap, in scrollLeft units. */
function snapPoints(box: HTMLElement): number[] {
  const cs = getComputedStyle(box);
  const padL = parseFloat(cs.scrollPaddingLeft) || 0, padR = parseFloat(cs.scrollPaddingRight) || 0;
  const br = box.getBoundingClientRect(), max = maxPos(box, 'x'), pts = [0, max];
  for (const c of Array.from(box.children) as HTMLElement[]) {
    const align = getComputedStyle(c).scrollSnapAlign.split(' ').pop();
    if (!align || align === 'none') continue;
    const cr = c.getBoundingClientRect(), left = box.scrollLeft + cr.left - br.left;
    const p = align === 'center' ? left + cr.width / 2 - box.clientWidth / 2 : align === 'end' ? left + cr.width - box.clientWidth + padR : left - padL;
    pts.push(clamp(p, 0, max));
  }
  return pts;
}

function stopFling() {
  if (flingRaf) cancelAnimationFrame(flingRaf);
  flingRaf = 0;
  const end = flingEnd; flingEnd = null; end?.();
}

/** Glide on after the finger lifts (iOS-like slow-down), landing on a snap point if the row snaps. */
function fling(box: HTMLElement, ax: Axis, v: number, snap: boolean, restore: () => void) {
  const from = getPos(box, ax), max = maxPos(box, ax), tau = 325;
  let to = clamp(from + v * tau, 0, max);
  if (snap) { const aim = to; to = snapPoints(box).reduce((b, p) => (Math.abs(p - aim) < Math.abs(b - aim) ? p : b)); }
  if (Math.abs(to - from) < 1) { restore(); return; }
  const t0 = performance.now(), k = snap ? 180 : tau;
  flingEnd = restore;
  const step = (now: number) => {
    const p = 1 - Math.exp(-(now - t0) / k);
    const pos = from + (to - from) * p;
    if (Math.abs(to - pos) < 0.5) { setPos(box, ax, to); flingRaf = 0; flingEnd = null; restore(); return; }
    setPos(box, ax, pos);
    flingRaf = requestAnimationFrame(step);
  };
  flingRaf = requestAnimationFrame(step);
}

function installDragScroll() {
  document.addEventListener('touchstart', (e) => {
    stopFling();
    const t = e.target as HTMLElement;
    drag = t?.classList?.contains('hx') && e.touches.length === 1
      ? { sw: t, x0: e.touches[0].clientX, y0: e.touches[0].clientY, axis: null, box: null, start: 0, snap: false, samples: [] }
      : null;
  }, { capture: true, passive: true });

  document.addEventListener('touchmove', (e) => {
    const d = drag;
    if (!d) return;
    const tp = e.touches[0];
    if (!tp || e.touches.length !== 1) { drag = null; return; }
    const dx = tp.clientX - d.x0, dy = tp.clientY - d.y0;
    if (!d.axis) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 8) return;
      d.axis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
      // It's a swipe, not a tap: take the switch away so lifting the finger neither taps nor ticks.
      d.sw.classList.add('hx-off');
      void d.sw.offsetWidth;
      d.box = scroller(d.sw, d.axis);
      if (d.box) {
        d.start = getPos(d.box, d.axis);
        if (d.axis === 'x' && getComputedStyle(d.box).scrollSnapType !== 'none') { d.snap = true; d.box.style.scrollSnapType = 'none'; }
      }
    }
    if (!d.box) return; // nothing to scroll this way (the rolling cards drag themselves)
    if (e.cancelable) e.preventDefault();
    const moved = d.axis === 'x' ? dx : dy;
    setPos(d.box, d.axis, clamp(d.start - moved, 0, maxPos(d.box, d.axis)));
    d.samples.push({ t: e.timeStamp, d: moved });
    while (d.samples.length > 2 && e.timeStamp - d.samples[0].t > 100) d.samples.shift();
  }, { capture: true, passive: false });

  const end = (e: TouchEvent) => {
    const d = drag;
    if (!d || e.touches.length) return;
    drag = null;
    if (!d.axis) return; // a tap: the switch ticks and the button's click goes through
    if (e.cancelable) e.preventDefault();
    swallowUntil = performance.now() + 150; // just the swipe's own lift, not the next real tap
    window.setTimeout(() => d.sw.classList.remove('hx-off'), 60);
    if (!d.box) return;
    const box = d.box, ax = d.axis, snap = d.snap;
    const restore = () => { if (snap) box.style.scrollSnapType = ''; };
    let v = 0;
    const s = d.samples, a = s[0], b = s[s.length - 1];
    if (a && b && b.t > a.t && e.timeStamp - b.t < 60) v = -(b.d - a.d) / (b.t - a.t);
    fling(box, ax, clamp(v, -6, 6), snap, restore);
  };
  document.addEventListener('touchend', end, { capture: true, passive: false });
  document.addEventListener('touchcancel', end, { capture: true, passive: false });

  // Belt and braces: no tap from a switch right after a swipe.
  document.addEventListener('click', (e) => {
    if (performance.now() < swallowUntil && (e.target as HTMLElement)?.classList?.contains('hx')) { e.stopImmediatePropagation(); e.preventDefault(); }
  }, true);
}

export function startIosHaptics() {
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  if (!ios || typeof navigator.vibrate === 'function') return;
  let mo: MutationObserver | null = null;
  let queued = false;
  const scan = () => { queued = false; if (hapticsOn()) document.querySelectorAll(TAPPABLE).forEach(arm); };
  const later = () => { if (!queued) { queued = true; requestAnimationFrame(scan); } };
  const apply = () => {
    if (hapticsOn()) {
      document.documentElement.dataset.ioshx = '';
      if (!mo) { mo = new MutationObserver(later); mo.observe(document.body, { childList: true, subtree: true }); }
      later();
    } else {
      delete document.documentElement.dataset.ioshx;
      mo?.disconnect(); mo = null;
      document.querySelectorAll('.hx').forEach((n) => n.remove());
    }
  };
  installDragScroll();
  window.addEventListener('noodle-haptics', apply);
  apply();
}
