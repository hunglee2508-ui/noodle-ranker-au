import { haptic } from './haptics';
/**
 * Swipe down to close any bottom sheet, like iOS.
 * Works for every `.sheet` inside a `.sheet-backdrop`: dragging down from the top of the sheet
 * moves it with the finger, and letting go past a threshold "taps" the backdrop, which closes it.
 */
export function installSheetSwipe() {
  let sheet: HTMLElement | null = null;
  let startY = 0, startX = 0, dy = 0, startT = 0, active = false, decided = false;

  const reset = (el: HTMLElement) => {
    el.style.transition = 'transform .25s cubic-bezier(.2,.9,.3,1)';
    el.style.transform = '';
    window.setTimeout(() => { el.style.transition = ''; }, 260);
  };

  const onStart = (e: TouchEvent) => {
    const target = e.target as HTMLElement;
    const s = target.closest<HTMLElement>('.sheet');
    if (!s || !s.parentElement?.classList.contains('sheet-backdrop')) return;
    // Leave inputs, maps and sideways scrollers alone.
    if (target.closest('input, textarea, select, .leaflet-container, .today-rail, .chipscroll, .deck, [data-noswipe]')) return;
    if (s.scrollTop > 0) return;
    sheet = s; startY = e.touches[0].clientY; startX = e.touches[0].clientX; dy = 0; startT = Date.now(); active = false; decided = false;
  };

  const onMove = (e: TouchEvent) => {
    if (!sheet) return;
    const y = e.touches[0].clientY - startY, x = e.touches[0].clientX - startX;
    if (!decided) {
      if (Math.abs(y) < 8 && Math.abs(x) < 8) return;
      decided = true;
      active = y > 0 && Math.abs(y) > Math.abs(x) && sheet.scrollTop <= 0;
      if (!active) { sheet = null; return; }
    }
    if (!active) return;
    dy = Math.max(0, y);
    e.preventDefault();
    sheet.style.transition = 'none';
    sheet.style.transform = `translateY(${dy}px)`;
    const back = sheet.parentElement as HTMLElement;
    back.style.backgroundColor = `rgba(35,24,15,${Math.max(0.05, 0.45 - dy / 900)})`;
  };

  const onEnd = () => {
    if (!sheet) return;
    const s = sheet; sheet = null;
    if (!active) return;
    const fast = dy > 60 && dy / Math.max(1, Date.now() - startT) > 0.6;
    const back = s.parentElement as HTMLElement;
    if (dy > Math.min(160, s.offsetHeight * 0.28) || fast) {
      s.style.transition = 'transform .2s ease-in';
      s.style.transform = `translateY(${s.offsetHeight}px)`;
      haptic(6);
      window.setTimeout(() => back.dispatchEvent(new MouseEvent('click', { bubbles: true })), 170);
    } else {
      back.style.backgroundColor = '';
      reset(s);
    }
  };

  document.addEventListener('touchstart', onStart, { passive: true });
  document.addEventListener('touchmove', onMove, { passive: false });
  document.addEventListener('touchend', onEnd, { passive: true });
  document.addEventListener('touchcancel', onEnd, { passive: true });
}

/**
 * 3D tilt: cards lean as you tilt the phone. Writes --tx / --ty (-1..1) on <html>; CSS does the rest.
 * iPhones need a one-off permission (asked from a button in Me › Look); Android just works.
 */
const TILT_KEY = 'noodle-tilt';
let tiltOn = false;

// iPhones and iPads show a "Allow motion?" prompt, so tilt waits for the user to switch it on there.
export const tiltNeedsPermission = () =>
  /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

export function tiltPref(): boolean | null {
  try { const v = localStorage.getItem(TILT_KEY); return v == null ? null : v === '1'; } catch { return null; }
}

export function startTilt() {
  if (tiltOn || typeof window === 'undefined' || !('DeviceOrientationEvent' in window)) return;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  tiltOn = true;
  document.documentElement.dataset.tilt = '';
  let base: { b: number; g: number } | null = null, tx = 0, ty = 0, gx = 0, gy = 0, raf = 0;
  const clamp = (v: number) => Math.max(-1, Math.min(1, v));
  window.addEventListener('deviceorientation', (e) => {
    if (e.beta == null || e.gamma == null) return;
    // Measure from how the phone was first held, and slowly follow if the user changes grip.
    base ??= { b: e.beta, g: e.gamma };
    base.b += (e.beta - base.b) * 0.01; base.g += (e.gamma - base.g) * 0.01;
    gx = clamp((e.gamma - base.g) / 20); gy = clamp((e.beta - base.b) / 20);
    if (!raf) raf = requestAnimationFrame(function step() {
      tx += (gx - tx) * 0.18; ty += (gy - ty) * 0.18;
      const s = document.documentElement.style;
      s.setProperty('--tx', tx.toFixed(3)); s.setProperty('--ty', ty.toFixed(3));
      raf = Math.abs(gx - tx) + Math.abs(gy - ty) > 0.002 ? requestAnimationFrame(step) : 0;
    });
  });
}

export function stopTilt() {
  try { localStorage.setItem(TILT_KEY, '0'); } catch { /* */ }
  location.reload();
}

/** Turn tilt on from a tap (iPhone asks for motion access here). Returns false if refused. */
export async function enableTilt(): Promise<boolean> {
  const D = DeviceOrientationEvent as unknown as { requestPermission?: () => Promise<string> };
  if (D.requestPermission) {
    const r = await D.requestPermission().catch(() => 'denied');
    if (r !== 'granted') return false;
  }
  try { localStorage.setItem(TILT_KEY, '1'); } catch { /* */ }
  startTilt();
  return true;
}

/** On load: Android and others start straight away (unless switched off); iPhone only if already allowed. */
export function autoTilt() {
  const pref = tiltPref();
  if (pref === false) return;
  if (!tiltNeedsPermission()) {
    // Newer Chrome has the permission call too but grants it without asking; it still wants a tap first.
    const D = DeviceOrientationEvent as unknown as { requestPermission?: () => Promise<string> };
    if (D.requestPermission) window.addEventListener('pointerdown', () => { D.requestPermission!().then((r) => r === 'granted' && startTilt()).catch(() => {}); }, { once: true });
    else startTilt();
  } else if (pref === true) {
    // iOS keeps the permission for the session only after a tap, so ask again on the first tap.
    const once = () => { enableTilt(); window.removeEventListener('pointerdown', once); };
    window.addEventListener('pointerdown', once, { once: true });
  }
}

/**
 * Press and hold anything with data-peek="<noodle key>" to get a quick-look card.
 * Fires a 'noodle-peek' event; the tap that follows the hold is swallowed so it doesn't also open the page.
 */
export function installPeek() {
  let timer = 0, sx = 0, sy = 0, fired = false;
  const cancel = () => { window.clearTimeout(timer); timer = 0; };
  document.addEventListener('pointerdown', (e) => {
    const el = (e.target as HTMLElement).closest<HTMLElement>('[data-peek]');
    fired = false;
    if (!el || e.button !== 0) return;
    sx = e.clientX; sy = e.clientY;
    timer = window.setTimeout(() => {
      fired = true;
      haptic(15);
      el.classList.add('peeking'); window.setTimeout(() => el.classList.remove('peeking'), 300);
      window.dispatchEvent(new CustomEvent('noodle-peek', { detail: el.dataset.peek }));
    }, 430);
  }, { passive: true });
  document.addEventListener('pointermove', (e) => { if (timer && Math.hypot(e.clientX - sx, e.clientY - sy) > 10) cancel(); }, { passive: true });
  document.addEventListener('pointerup', cancel, { passive: true });
  document.addEventListener('pointercancel', cancel, { passive: true });
  document.addEventListener('click', (e) => { if ((e.target as HTMLElement).closest?.('[data-haptic], #haptic-switch')) return; if (fired) { e.stopPropagation(); e.preventDefault(); fired = false; } }, true);
  document.addEventListener('contextmenu', (e) => { if ((e.target as HTMLElement).closest('[data-peek]')) e.preventDefault(); });
}

/**
 * Sheets slide back down when closed, like iOS, instead of vanishing.
 * Catches a real tap on the backdrop or a sheet's × before React sees it, plays the slide-down,
 * then passes the same tap on. Only for ones that close on tap (they have a click handler);
 * the swipe-down above already slid its sheet away, and its tap is synthetic, so it goes straight through.
 */
export function installSheetClose() {
  const hasClick = (el: Element) => {
    const k = Object.keys(el).find((x) => x.startsWith('__reactProps'));
    return !!k && typeof (el as unknown as Record<string, { onClick?: unknown }>)[k]?.onClick === 'function';
  };
  document.addEventListener('click', (e) => {
    if (!e.isTrusted || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const target = e.target as HTMLElement;
    let back: HTMLElement | null = null, hit: HTMLElement | null = null;
    if (target.classList?.contains('sheet-backdrop')) { back = target; hit = target; }
    else {
      const x = target.closest?.<HTMLElement>('.close');
      const s = x?.parentElement;
      if (x && s?.classList.contains('sheet') && s.parentElement?.classList.contains('sheet-backdrop')) { back = s.parentElement; hit = x; }
    }
    if (!back || !hit || back.classList.contains('closing') || !hasClick(hit)) return;
    const sheet = back.querySelector<HTMLElement>(':scope > .sheet');
    if (!sheet) return;
    e.stopPropagation(); e.preventDefault();
    back.classList.add('closing');
    const go = hit;
    window.setTimeout(() => {
      go.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
      // Didn't close after all (a sheet that asks first): put it back.
      window.setTimeout(() => { if (back!.isConnected) back!.classList.remove('closing'); }, 60);
    }, 200);
  }, true);
}
