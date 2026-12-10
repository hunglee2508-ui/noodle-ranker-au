/**
 * iPhone haptics. Safari has no vibration API, and it only plays the switch "tick" when a
 * finger really taps a switch: toggling one from code is ignored. So on iPhone we lay an
 * invisible switch over the app's main buttons. The finger taps the switch (tick), and the
 * click carries on up to the button as usual.
 * Only for simple buttons: anything holding another control, and the swipeable cards, is skipped.
 */
const SEL = [
  '.bottom-nav button', '.actions button', '.fav-btn', '.chip', '.mood', '.vibe', '.bell', '.streak-chip',
  '.tabs button', '.subtabs button', '.fc-btn', '.mate', '.notif-main', '.today-card', '.deck-nav button',
  '.hero-search', '.mini-search', '.mates-new', '.notif-push', '.top-picks button', '.notd-card', '.face-card',
  '.filters-btn', '.store-chip', '.ate-btn', '.cart-tick', '.qty button', '.pantry button', '.close', '.reacts button',
].join(',');

function arm(el: Element) {
  if (!(el instanceof HTMLElement) || el.querySelector(':scope > .hx')) return;
  if (el.closest('.fc, .deck-card') || (el as HTMLButtonElement).disabled) return;
  if (el.querySelector('button, a, input, select, textarea')) return;
  const sw = document.createElement('input');
  sw.type = 'checkbox';
  sw.setAttribute('switch', '');
  sw.className = 'hx';
  sw.tabIndex = -1;
  sw.setAttribute('aria-hidden', 'true');
  if (getComputedStyle(el).position === 'static') el.style.position = 'relative';
  el.appendChild(sw);
}

export function startIosHaptics() {
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  if (!ios || typeof navigator.vibrate === 'function') return;
  document.documentElement.dataset.ioshx = '';
  let queued = false;
  const scan = () => { queued = false; document.querySelectorAll(SEL).forEach(arm); };
  const later = () => { if (!queued) { queued = true; requestAnimationFrame(scan); } };
  new MutationObserver(later).observe(document.body, { childList: true, subtree: true });
  later();
}
