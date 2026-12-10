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
      navigator.vibrate?.(6);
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
