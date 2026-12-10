/**
 * iPhone haptics. Safari has no vibration API, and it only plays the switch "tick" when a
 * finger really taps a switch: toggling one from code is ignored. So on iPhone we lay an
 * invisible switch over the app's main buttons. The finger taps the switch (tick), and the
 * click carries on up to the button as usual.
 * Only for simple buttons, and never inside something you swipe sideways (rails, the rolling
 * cards): there a switch under the finger turns the swipe into a tap. The ♡ on a card
 * and the deck arrows still get one.
 */
const SEL = [
  '.bottom-nav button', '.actions button', '.fav-btn', '.chip', '.mood', '.vibe', '.bell', '.streak-chip',
  '.tabs button', '.subtabs button', '.fc-btn', '.mate', '.notif-main', '.today-card', '.deck-nav button',
  '.hero-search', '.mini-search', '.mates-new', '.notif-push', '.top-picks button', '.notd-card', '.face-card',
  '.fc-heart', '.filters-btn', '.store-chip', '.ate-btn', '.cart-tick', '.qty button', '.pantry button', '.close', '.reacts button',
].join(',');

/** True if the element sits in something that scrolls sideways (a rail) or the rolling cards. */
function inSwipeArea(el: HTMLElement) {
  for (let a = el.parentElement; a && a !== document.body; a = a.parentElement) {
    if (a.classList.contains('deck')) return true;
    const ox = getComputedStyle(a).overflowX;
    if (ox === 'auto' || ox === 'scroll') return true;
  }
  return false;
}

function arm(el: Element) {
  if (!(el instanceof HTMLElement) || el.querySelector(':scope > .hx')) return;
  if ((el as HTMLButtonElement).disabled) return;
  if (el.querySelector('button, a, input, select, textarea')) return;
  // A switch under the finger turns a sideways swipe into a tap on iPhone, so nothing that
  // sits in a rail or on the rolling cards gets one (the small buttons on a card are fine).
  if (!el.matches('.fc-heart, .deck-nav button') && inSwipeArea(el)) return;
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
