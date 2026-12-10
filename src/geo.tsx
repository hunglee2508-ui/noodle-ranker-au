import { t } from './i18n';
import shops from './data/shops.json';

const isIOS = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

/** A plain message for a failed location request, with where to switch it on for this device. */
export function locErrorText(e: GeolocationPositionError | null) {
  if (e && e.code !== e.PERMISSION_DENIED) return t('Could not find you just now. Try again, or pick your area below.');
  if (isIOS()) return t('Location is blocked. On iPhone: Settings › Privacy & Security › Location Services › Safari Websites › While Using. Or pick your area below.');
  return t('Location is blocked. Tap the lock icon next to the web address, allow Location, then try again. Or pick your area below.');
}

/** Suburbs we have shops in, with a point to measure distance from. */
export const AREAS: { name: string; lat: number; lng: number }[] = (() => {
  const seen = new Map<string, { name: string; lat: number; lng: number }>();
  for (const s of shops as { area: string; lat?: number; lng?: number }[]) {
    if (s.lat == null || s.lng == null) continue;
    const name = s.area.split(',')[0].trim();
    if (!seen.has(name)) seen.set(name, { name, lat: s.lat, lng: s.lng });
  }
  return [...seen.values()].sort((a, b) => a.name.localeCompare(b.name));
})();

export function AreaPicker({ onPick }: { onPick: (p: { lat: number; lng: number }) => void }) {
  return (
    <select className="area-pick" defaultValue="" aria-label={t('Pick your area')}
      onChange={(e) => { const a = AREAS.find((x) => x.name === e.target.value); if (a) onPick({ lat: a.lat, lng: a.lng }); }}>
      <option value="" disabled>📍 {t('Pick your area')}</option>
      {AREAS.map((a) => <option key={a.name} value={a.name}>{a.name}</option>)}
    </select>
  );
}
