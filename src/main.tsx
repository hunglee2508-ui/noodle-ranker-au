import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { MeProvider } from './me';
import { LangProvider, useLang, loadLang, startLang } from './i18n';

/** Remount the app when the language changes so every label updates. */
function Root() { const { lang } = useLang(); return <App key={lang} />; }
import './styles.css';
import { installSheetSwipe, installSheetClose, autoTilt, installPeek } from './gestures';
import { startIosHaptics } from './iosHaptics';
import { installTapHaptics } from './haptics';

installSheetSwipe();
installSheetClose();
installPeek();
autoTilt();
installTapHaptics();
startIosHaptics();

loadLang(startLang()).finally(() => {
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <LangProvider>
        <MeProvider>
          <Root />
        </MeProvider>
      </LangProvider>
    </StrictMode>,
  );
  closeSplash();
});

// Close the opening animation once the app has drawn: the screen shrinks into the bowl.
// Waits for the animation to finish (about 7 s the first time, 0.5 s after) unless it's tapped to skip.
function closeSplash() {
  const splash = document.getElementById('splash');
  if (splash) {
    const quick = splash.classList.contains('quick');
    let done = false;
    const hide = () => {
      if (done) return;
      done = true;
      const r = splash.querySelector('svg')?.getBoundingClientRect();
      if (r && r.width) { splash.style.setProperty('--ix', `${r.left + r.width / 2}px`); splash.style.setProperty('--iy', `${r.top + r.height / 2}px`); }
      splash.classList.add('gone');
      window.setTimeout(() => splash.remove(), 650);
    };
    // performance.now() counts from when the page started opening.
    // A tap on the opening animation skips the rest of it.
    (window as unknown as { __skipSplash?: () => void }).__skipSplash = hide;
    if (splash.hasAttribute('data-skip')) { requestAnimationFrame(hide); return; }
    requestAnimationFrame(() => window.setTimeout(hide, Math.max(60, (quick ? 500 : 6450) - performance.now())));
  }
}

// After an update, an old copy of the app can ask for a file the new one no longer has. Reload once to get the new copy.
window.addEventListener('vite:preloadError', (e) => {
  try {
    if (sessionStorage.getItem('noodle-reloaded')) return;
    sessionStorage.setItem('noodle-reloaded', '1');
  } catch { return; }
  e.preventDefault();
  location.reload();
});

// Offline/installable support. Fails quietly where service workers aren't allowed (e.g. sandboxed previews).
if ('serviceWorker' in navigator && location.protocol === 'https:') {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {});
  });
}

// Send crashes to the server so they show on the admin screen. Max 5 per visit, no duplicates.
if (location.protocol === 'https:') {
  const sent = new Set<string>();
  const report = (message: string, at: string) => {
    if (sent.size >= 5 || sent.has(message) || /ResizeObserver|Script error/.test(message)) return;
    sent.add(message);
    fetch('/api/errors', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ message, at: `${at} @ ${location.pathname} v${__BUILD__}` }), keepalive: true }).catch(() => {});
  };
  window.addEventListener('error', (e) => report(String(e.message), `${e.filename ?? ''}:${e.lineno ?? ''}`));
  window.addEventListener('unhandledrejection', (e) => report(String((e.reason as Error)?.message ?? e.reason), 'promise'));
}

// Escape closes the sheet on top (keyboards, iPad, desktop): its × button if it has one, else a tap outside it.
window.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape' || e.defaultPrevented) return;
  const sheets = document.querySelectorAll<HTMLElement>('.sheet-backdrop');
  const top = sheets[sheets.length - 1];
  if (!top) return;
  e.preventDefault();
  const x = top.querySelector<HTMLElement>(':scope > * > button.close');
  (x && x.closest('.sheet-backdrop') === top ? x : top).click();
});
