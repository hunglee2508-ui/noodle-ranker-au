/**
 * Haptic taps on every phone.
 * Android: the Vibration API. iPhone (iOS 18+): Safari has no vibration API, but toggling a native
 * switch control gives a light Taptic tap, so we keep a hidden one and flip it.
 */
let last = 0;

/**
 * iOS only gives the switch tap when the toggle happens during a real touch, so the first tap
 * must run straight away (not in a timer). A fresh hidden switch each time, inside its label,
 * matches what Safari expects.
 */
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
    if (typeof navigator.vibrate === 'function') { navigator.vibrate(pattern); return; }
    // Don't buzz faster than the Taptic engine can keep up.
    const now = performance.now();
    if (now - last < 45) return;
    last = now;
    const taps = Array.isArray(pattern) ? Math.ceil(pattern.length / 2) : 1;
    iosTap();
    for (let i = 1; i < taps; i++) window.setTimeout(iosTap, i * 90);
  } catch { /* no haptics here */ }
}
