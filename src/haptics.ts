/**
 * Haptic taps on every phone.
 * Android: the Vibration API. iPhone: Safari has no vibration API. Up to iOS 26.4 toggling a hidden
 * native switch from code gives a light Taptic tap; from iOS 26.5 only a real finger on a switch
 * does, which iosHaptics.ts handles by laying invisible switches over buttons.
 * Can be switched off in Me › Look (stored in localStorage).
 */
const KEY = 'noodle-haptics';
let last = 0;
/** When anything last asked for a buzz (explicit calls and the automatic tap buzz). */
let lastAsk = 0;
/** When a real switch under the finger last ticked by itself (iPhone overlays). */
let nativeTickAt = 0;

export const hapticsOn = () => { try { return localStorage.getItem(KEY) !== '0'; } catch { return true; } };
export const setHaptics = (on: boolean) => {
  try { localStorage.setItem(KEY, on ? '1' : '0'); } catch { /* */ }
  window.dispatchEvent(new Event('noodle-haptics'));
  if (on) haptic(12);
};

/** Programmatic switch toggle: gives a tick on iOS 17.4 to 26.4 during a user gesture. */
function iosTap() {
  const label = document.createElement('label');
  label.setAttribute('aria-hidden', 'true');
  label.dataset.haptic = '';
  label.style.display = 'none';
  const input = document.createElement('input');
  input.type = 'checkbox';
  input.setAttribute('switch', '');
  label.appendChild(input);
  document.head.appendChild(label);
  label.click();
  label.remove();
}

export function haptic(pattern: number | number[] = 10) {
  try {
    if (!hapticsOn()) return;
    const now = performance.now();
    lastAsk = now;
    if (typeof navigator.vibrate === 'function') { navigator.vibrate(pattern); return; }
    // The switch under the finger already ticked for this tap.
    if (now - nativeTickAt < 150) return;
    // Don't buzz faster than the Taptic engine can keep up.
    if (now - last < 45) return;
    last = now;
    const taps = Array.isArray(pattern) ? Math.ceil(pattern.length / 2) : 1;
    iosTap();
    for (let i = 1; i < taps; i++) window.setTimeout(iosTap, i * 90);
  } catch { /* no haptics here */ }
}

/** Things a finger taps that should give a light buzz. */
export const TAPPABLE = [
  'button', '[role=button]', '[role=tab]', '[role=radio]', '[role=menuitem]', 'a[href]', 'summary',
  '.chip', '.mood', '.vibe', '.today-card', '.notd-card', '.face-card', '.store-chip', '.fc-heart',
].join(',');

/**
 * One light buzz on every real tap of a button, chip, tab or link. A click only fires for a tap,
 * never for a scroll or swipe, so scrolling stays silent. Taps that already buzz (their own
 * pattern, or the iPhone switch under the finger) are not doubled.
 */
export function installTapHaptics() {
  document.addEventListener('click', (e) => {
    const target = e.target as Element | null;
    if (!e.isTrusted || !(target instanceof Element)) return;
    if (target.matches('input[switch]')) { nativeTickAt = performance.now(); return; }
    if (target.closest('[data-haptic], [data-nobuzz]')) return;
    const el = target.closest<HTMLElement>(TAPPABLE);
    if (!el || (el as HTMLButtonElement).disabled || el.getAttribute('aria-disabled') === 'true') return;
    const at = performance.now();
    // Let the button's own handler run first; if it buzzed with its own pattern, leave it.
    window.setTimeout(() => { if (lastAsk < at) haptic(8); }, 0);
  }, true);
}
