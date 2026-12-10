/**
 * Haptic taps on every phone.
 * Android: the Vibration API. iPhone (iOS 18+): Safari has no vibration API, but toggling a native
 * switch control gives a light Taptic tap, so we keep a hidden one and flip it.
 */
let label: HTMLLabelElement | null = null;
let last = 0;

function iosTap() {
  if (!label) {
    const input = document.createElement('input');
    input.type = 'checkbox'; input.setAttribute('switch', ''); input.id = 'haptic-switch';
    input.setAttribute('aria-hidden', 'true'); input.tabIndex = -1;
    input.style.cssText = 'position:fixed;opacity:0;pointer-events:none;width:1px;height:1px;left:-10px;top:-10px';
    label = document.createElement('label');
    label.htmlFor = 'haptic-switch'; label.dataset.haptic = '';
    label.style.cssText = 'position:fixed;opacity:0;pointer-events:none;width:1px;height:1px;left:-10px;top:-10px';
    document.body.append(input, label);
  }
  label.click();
}

export function haptic(pattern: number | number[] = 10) {
  try {
    if (typeof navigator.vibrate === 'function') { navigator.vibrate(pattern); return; }
    // Don't buzz faster than the Taptic engine can keep up.
    const now = performance.now();
    if (now - last < 45) return;
    last = now;
    const taps = Array.isArray(pattern) ? Math.ceil(pattern.length / 2) : 1;
    for (let i = 0; i < taps; i++) window.setTimeout(iosTap, i * 90);
  } catch { /* no haptics here */ }
}
