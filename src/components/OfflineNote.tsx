import { t } from '../i18n';
import { useEffect, useState } from 'react';
import { LAST_CHECK, dayMonth } from './PriceNote';

/** Small pill while there's no signal: the app still works, with prices as last checked. */
export default function OfflineNote() {
  const [offline, setOffline] = useState(typeof navigator !== 'undefined' && navigator.onLine === false);
  useEffect(() => {
    const on = () => setOffline(false);
    const off = () => setOffline(true);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    return () => { window.removeEventListener('online', on); window.removeEventListener('offline', off); };
  }, []);
  if (!offline) return null;
  const when = dayMonth(LAST_CHECK);
  return (
    <div className="offline-note" role="status">
      📶 {when ? t('Offline · prices from {d}', { d: when }) : t('Offline · showing saved prices')}
    </div>
  );
}
