import { t } from '../i18n';
import { useEffect, useState } from 'react';

const TRIED = 'noodle-auto-updated';

/** Drop the saved app (not the saved photos) and load the newest version. */
async function loadNewest() {
  try {
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => !k.startsWith('noodle-img')).map((k) => caches.delete(k)));
    const reg = await navigator.serviceWorker?.getRegistration();
    await reg?.update();
  } catch { /* still reload */ }
  location.reload();
}

/**
 * Keeps every phone on the newest version. When a newer build has been published, the app
 * updates itself as it opens or comes back to the front, so nobody is cut off mid-tap.
 * While it's in use, a banner offers the update instead.
 */
export default function UpdateBanner() {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let opening = true; // the first check runs as the app opens
    const check = () => {
      if (document.hidden) return;
      const auto = opening;
      opening = false;
      fetch(`/version.json?t=${Date.now()}`, { cache: 'no-store' })
        .then((r) => (r.ok ? r.json() : null))
        .then((j) => {
          if (!j?.build || j.build === __BUILD__) return;
          let tried = '';
          try { tried = sessionStorage.getItem(TRIED) ?? ''; } catch { /* */ }
          // Update on its own once per new build; if that didn't take, fall back to the banner.
          if (auto && tried !== j.build) {
            try { sessionStorage.setItem(TRIED, j.build); } catch { /* */ }
            loadNewest();
          } else setReady(true);
        })
        .catch(() => {});
    };
    const onVisible = () => { if (!document.hidden) { opening = true; check(); } };
    check();
    const timer = window.setInterval(check, 5 * 60 * 1000);
    document.addEventListener('visibilitychange', onVisible);
    return () => { window.clearInterval(timer); document.removeEventListener('visibilitychange', onVisible); };
  }, []);
  if (!ready) return null;
  return (
    <button className="update-banner" onClick={loadNewest}>
      ✨ {t('New version ready')} <b>{t('Tap to update')}</b>
    </button>
  );
}
