import { useSyncExternalStore } from 'react';

/** Cities we list shops for, with a map centre and the local time zone (for opening hours). */
export interface City { name: string; state: string; lat: number; lng: number; zoom: number; tz: string }
export const CITIES: City[] = [
  { name: 'Sydney', state: 'NSW', lat: -33.87, lng: 151.1, zoom: 10, tz: 'Australia/Sydney' },
  { name: 'Melbourne', state: 'VIC', lat: -37.83, lng: 145.05, zoom: 10, tz: 'Australia/Melbourne' },
  { name: 'Brisbane', state: 'QLD', lat: -27.5, lng: 153.03, zoom: 10, tz: 'Australia/Brisbane' },
  { name: 'Gold Coast', state: 'QLD', lat: -28.0, lng: 153.4, zoom: 11, tz: 'Australia/Brisbane' },
  { name: 'Perth', state: 'WA', lat: -31.95, lng: 115.88, zoom: 10, tz: 'Australia/Perth' },
  { name: 'Geelong', state: 'VIC', lat: -38.15, lng: 144.36, zoom: 12, tz: 'Australia/Melbourne' },
  { name: 'Adelaide', state: 'SA', lat: -34.9, lng: 138.6, zoom: 11, tz: 'Australia/Adelaide' },
  { name: 'Canberra', state: 'ACT', lat: -35.28, lng: 149.13, zoom: 11, tz: 'Australia/Sydney' },
  { name: 'Hobart', state: 'TAS', lat: -42.88, lng: 147.33, zoom: 12, tz: 'Australia/Hobart' },
  { name: 'Darwin', state: 'NT', lat: -12.45, lng: 130.85, zoom: 12, tz: 'Australia/Darwin' },
  { name: 'Newcastle', state: 'NSW', lat: -32.93, lng: 151.75, zoom: 12, tz: 'Australia/Sydney' },
  { name: 'Wollongong', state: 'NSW', lat: -34.42, lng: 150.89, zoom: 12, tz: 'Australia/Sydney' },
];
export const cityByName = (n: string | undefined) => CITIES.find((c) => c.name === n) ?? CITIES[0];

const KEY = 'noodle-city';
/** First guess from the phone's time zone (no location prompt needed). */
function guess(): string {
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone ?? '';
  const map: Record<string, string> = { 'Australia/Melbourne': 'Melbourne', 'Australia/Brisbane': 'Brisbane', 'Australia/Perth': 'Perth', 'Australia/Adelaide': 'Adelaide', 'Australia/Hobart': 'Hobart', 'Australia/Darwin': 'Darwin' };
  return map[tz] ?? 'Sydney';
}
let city = (() => { try { return localStorage.getItem(KEY) || guess(); } catch { return 'Sydney'; } })();
const subs = new Set<() => void>();
export const getCity = () => city;
export function setCity(name: string) {
  city = name;
  try { localStorage.setItem(KEY, name); } catch { /* private mode */ }
  subs.forEach((f) => f());
}
export const useCity = () => useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, getCity);

/** Nearest city to a point, for when someone shares their location. */
export function nearestCity(p: { lat: number; lng: number }) {
  let best = CITIES[0], d = Infinity;
  for (const c of CITIES) { const x = (c.lat - p.lat) ** 2 + (c.lng - p.lng) ** 2; if (x < d) { d = x; best = c; } }
  return best;
}
