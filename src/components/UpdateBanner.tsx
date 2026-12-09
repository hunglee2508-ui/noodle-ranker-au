import { t } from '../i18n';
import { useEffect, useState } from 'react';

/** Shows a banner when a newer version of the app has been published, and loads it on tap. */
export default function UpdateBanner() {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const check = () => {
      if (document.hidden) return;
      fetch(`./version.json?t=${Date.now()}`, { cache: 'no-store' })
        .then((r) => (r.ok ? r.json() : null))
        .then((j) => { if (j?.build && j.build !== __BUILD__) setReady(true); })
        .catch(() => {});
    };
    check();
    const timer = window.setInterval(check, 5 * 60 * 1000);
    document.addEventListener('visibilitychange', check);
    return () => { window.clearInterval(timer); document.removeEventListener('visibilitychange', check); };
  }, []);
  if (!ready) return null;
  const update = async () => {
    try {
      const keys = await caches.keys();
      await Promise.all(keys.map((k) => caches.delete(k)));
      const reg = await navigator.serviceWorker?.getRegistration();
      await reg?.update();
    } catch { /* still reload */ }
    location.reload();
  };
  return (
    <button className="update-banner" onClick={update}>
      ✨ {t('New version ready')} <b>{t('Tap to update')}</b>
    </button>
  );
}
