import { t } from './i18n';
import shops from './data/shops.json';
import { useState } from 'react';
import { CITIES, setCity, useCity } from './city';

const isIOS = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

/** A plain message for a failed location request, with where to switch it on for this device. */
export function locErrorText(e: GeolocationPositionError | null) {
  if (e && e.code !== e.PERMISSION_DENIED) return t('Could not find you just now. Try again, or pick your area below.');
  if (isIOS()) return t('Location is blocked. On iPhone: Settings › Privacy & Security › Location Services › Safari Websites › While Using. Or pick your area below.');
  return t('Location is blocked. Tap the lock icon next to the web address, allow Location, then try again. Or pick your area below.');
}

export interface Area { name: string; city: string; lat: number; lng: number; shops: number }
type RawShop = { area: string; lat?: number; lng?: number; city?: string };

/** "Adelaide CBD (Gouger St)" -> "Adelaide CBD", "World Square, Sydney CBD" -> "World Square". */
const areaName = (a: string) => a.split(',')[0].replace(/\s*\(.*\)\s*$/, '').trim();

/** Suburbs we have shops in, per city, with a point to measure distance from. */
export function areasIn(city: string): Area[] {
  const seen = new Map<string, Area>();
  for (const s of shops as RawShop[]) {
    if (s.lat == null || s.lng == null || (s.city ?? 'Sydney') !== city) continue;
    const name = areaName(s.area);
    const a = seen.get(name);
    if (a) a.shops++;
    else seen.set(name, { name, city, lat: s.lat, lng: s.lng, shops: 1 });
  }
  return [...seen.values()].sort((a, b) => a.name.localeCompare(b.name));
}

/** Cities that have at least one shop with a map point, in the usual order. */
export const pickCities = () => CITIES.filter((c) => areasIn(c.name).length > 0);

const AREA_KEY = 'noodle-area';
/** The area picked last time, if it still exists in the shop list. */
export function savedArea(): Area | null {
  try {
    const v = JSON.parse(localStorage.getItem(AREA_KEY) || 'null') as { city?: string; name?: string } | null;
    if (!v?.city || !v.name) return null;
    return areasIn(v.city).find((a) => a.name === v.name) ?? null;
  } catch { return null; }
}
function saveArea(a: Area) {
  try { localStorage.setItem(AREA_KEY, JSON.stringify({ city: a.city, name: a.name })); } catch { /* private mode */ }
}

/** City first, then a suburb in it. Both remembered. A city with one area picks it straight away. */
export function AreaPicker({ onPick, withCity = true }: { onPick: (a: Area) => void; withCity?: boolean }) {
  const cityName = useCity();
  const areas = areasIn(cityName);
  const last = savedArea();
  const [picked, setPicked] = useState(last?.city === cityName ? last.name : '');
  const choose = (a: Area) => { setPicked(a.name); saveArea(a); onPick(a); };
  return (
    <div className="area-picker">
      {withCity && (
        <select className="area-pick city" value={cityName} aria-label={t('City')}
          onChange={(e) => {
            setCity(e.target.value);
            const next = areasIn(e.target.value);
            if (next.length === 1) choose(next[0]); else setPicked('');
          }}>
          {pickCities().map((c) => <option key={c.name} value={c.name}>{t(c.name)} ({c.state})</option>)}
        </select>
      )}
      <select className="area-pick" value={areas.some((a) => a.name === picked) ? picked : ''} aria-label={t('Pick your area')}
        onChange={(e) => { const a = areas.find((x) => x.name === e.target.value); if (a) choose(a); }}>
        <option value="" disabled>📍 {t('Pick your area')}</option>
        {areas.map((a) => <option key={a.name} value={a.name}>{a.name}</option>)}
      </select>
    </div>
  );
}
