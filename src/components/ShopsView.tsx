import { Tip } from './Tip';
import { t } from '../i18n';
import { locErrorText, AreaPicker } from '../geo';
import { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import shops from '../data/shops.json';
import hoursData from '../data/shop-hours.json';
import type { Shop } from '../types';
import { CITIES, cityByName, nearestCity, setCity, useCity } from '../city';

const mapsUrl = (s: Shop) =>
  `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${s.name === 'KMALL09' ? 'KMall09' : s.name} ${s.area}`)}`;
const HOURS = hoursData as Record<string, { hours: Record<string, string> }>;
const DAYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
/** Opening state in the shop's own time zone: open (with closing time), closed (with next opening), or unknown. */
export function openState(s: Shop, now = new Date()): { open: boolean; label: string } | null {
  const h = HOURS[`${s.name}|${s.area}`]?.hours;
  if (!h) return null;
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-AU', { timeZone: cityByName(s.city).tz, weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(now).map((p) => [p.type, p.value]));
  const d = DAYS.indexOf(String(parts.weekday).toLowerCase().slice(0, 3));
  const mins = Number(parts.hour) * 60 + Number(parts.minute);
  const span = (day: number) => { const v = h[DAYS[(day + 7) % 7]]; if (!v || v === 'closed') return null; const [a, b] = v.split('-').map((x) => { const [hh, mm] = x.split(':').map(Number); return hh * 60 + mm; }); return { a, b: b <= a ? b + 1440 : b, raw: v.split('-') }; };
  const today = span(d), yest = span(d - 1);
  if (yest && yest.b > 1440 && mins < yest.b - 1440) return { open: true, label: t('Open until {x}', { x: yest.raw[1] }) };
  if (today && mins >= today.a && mins < today.b) return { open: true, label: t('Open until {x}', { x: today.raw[1] }) };
  if (today && mins < today.a) return { open: false, label: t('Opens {x}', { x: today.raw[0] }) };
  return { open: false, label: t('Closed now') };
}
const label = (s: Shop) => (s.name === 'KMALL09' ? 'KMall09' : s.name);

function km(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const R = 6371, r = Math.PI / 180;
  const x = Math.sin(((b.lat - a.lat) * r) / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(((b.lng - a.lng) * r) / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(x));
}

const KIND_COLOUR: Record<string, string> = {
  'Pan-Asian': '#C8401E', Korean: '#0047A0', Japanese: '#7B2CBF', Thai: '#E86A10', Vietnamese: '#3F7A2A', Chinese: '#B5179E', Online: '#8A89A8',
};

/** Asian grocers in your city on a map, nearest first once you share your location. */
export default function ShopsView() {
  const cityName = useCity();
  const city = cityByName(cityName);
  const everywhere = shops as Shop[];
  // Cities that actually have shops, in the CITIES order; online shops count for their city only.
  const cities = useMemo(() => CITIES.filter((c) => everywhere.some((s) => (s.city ?? 'Sydney') === c.name)), [everywhere]);
  const all = useMemo(() => everywhere.filter((s) => (s.city ?? 'Sydney') === city.name), [everywhere, city.name]);
  const kinds = useMemo(() => [...new Set(all.map((s) => s.kind))], [all]);
  const [kind, setKind] = useState<string>('All');
  const [openOnly, setOpenOnly] = useState(false);
  const [spot, setSpot] = useState<{ lat: number; lng: number } | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const mapEl = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layer = useRef<L.LayerGroup | null>(null);

  const list = useMemo(() => {
    // Open now keeps shops we know are open, then shops whose hours we don't know (never guessed), so a city with no hours isn't left empty.
    let l = all.filter((s) => (kind === 'All' || s.kind === kind) && (!openOnly || openState(s)?.open !== false));
    if (openOnly) l = [...l.filter((s) => openState(s)), ...l.filter((s) => !openState(s))];
    if (!spot) return l;
    return l.map((s) => ({ ...s, dist: s.lat != null ? km(spot, { lat: s.lat, lng: s.lng! }) : Infinity })).sort((a, b) => a.dist - b.dist);
  }, [all, kind, spot, openOnly]);

  useEffect(() => {
    if (!mapEl.current || mapRef.current) return;
    const m = L.map(mapEl.current, { zoomControl: false, attributionControl: true }).setView([city.lat, city.lng], city.zoom);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 18, attribution: '© OpenStreetMap contributors',
    }).addTo(m);
    L.control.zoom({ position: 'bottomright' }).addTo(m);
    mapRef.current = m;
    layer.current = L.layerGroup().addTo(m);
    return () => { m.remove(); mapRef.current = null; };
  }, []);

  useEffect(() => {
    const m = mapRef.current, g = layer.current;
    if (!m || !g) return;
    g.clearLayers();
    const pts: L.LatLngExpression[] = [];
    for (const s of list) {
      if (s.lat == null || s.lng == null) continue;
      const c = KIND_COLOUR[s.kind] ?? '#4A2C1A';
      L.circleMarker([s.lat, s.lng], { radius: 8, color: '#4A2C1A', weight: 2, fillColor: c, fillOpacity: 1 })
        .bindPopup(`<b>${label(s)}</b><br>${s.area}<br><a href="${mapsUrl(s)}" target="_blank" rel="noreferrer">${t('Directions')}</a>`)
        .addTo(g);
      pts.push([s.lat, s.lng]);
    }
    if (spot) {
      L.circleMarker([spot.lat, spot.lng], { radius: 9, color: '#fff', weight: 3, fillColor: '#3F7A2A', fillOpacity: 1 }).bindPopup(t('You')).addTo(g);
      const near = list.slice(0, 3).filter((s) => s.lat != null).map((s) => [s.lat!, s.lng!] as L.LatLngTuple);
      m.fitBounds(L.latLngBounds([[spot.lat, spot.lng], ...near]).pad(0.25));
    } else if (pts.length) m.fitBounds(L.latLngBounds(pts).pad(0.1));
    else m.setView([city.lat, city.lng], city.zoom);
  }, [list, spot, city]);

  const locate = () => {
    if (!navigator.geolocation) { setErr(t('Location is not available on this device.')); return; }
    navigator.geolocation.getCurrentPosition(
      (p) => {
        const here = { lat: p.coords.latitude, lng: p.coords.longitude };
        // Sharing your location also switches to the nearest city we cover.
        const near = nearestCity(here);
        if (near.name !== city.name && cities.some((c) => c.name === near.name)) setCity(near.name);
        setSpot(here); setErr(null);
      },
      (e) => setErr(locErrorText(e)),
      { timeout: 10000, maximumAge: 600000 },
    );
  };

  return (
    <div className="shops">
      <div className="city-row chipscroll" role="radiogroup" aria-label={t('City')}>
        {cities.map((c) => (
          <button key={c.name} role="radio" aria-checked={c.name === city.name} className={`chip sm ${c.name === city.name ? 'on' : ''}`} onClick={() => { setCity(c.name); setSpot(null); setKind('All'); }}>
            {t(c.name)}
          </button>
        ))}
      </div>
      <div className="shops-map" ref={mapEl} aria-label={t('Map of Asian grocers in {x}', { x: t(city.name) })} />
      <div className="shops-bar">
        <button className={`chip sm ${spot ? 'on' : ''}`} onClick={locate}>📍 {spot ? t('Sorted by distance') : t('Nearest to me')}</button>
        <div className="chipscroll">
          <button className={`chip sm ${openOnly ? 'on' : ''}`} onClick={() => setOpenOnly((v) => !v)}>🟢 {t('Open now only')}</button>
          {['All', ...kinds].map((k) => (
            <button key={k} className={`chip sm ${kind === k ? 'on' : ''}`} onClick={() => setKind(k)}>
              {k !== 'All' && <i className="kdot" style={{ background: KIND_COLOUR[k] ?? '#4A2C1A' }} />}{t(k)}
            </button>
          ))}
        </div>
      </div>
      <Tip id="shops" icon="📍">{t('Tap Nearest to me to sort by distance, or Open now only to hide shops that are closed. Tap a shop for directions.')}</Tip>
      {err && <><p className="small pc-err">{err}</p><AreaPicker withCity={false} onPick={(p) => { setSpot({ lat: p.lat, lng: p.lng }); setErr(null); }} /></>}
      {openOnly && (() => { const known = list.filter((s) => openState(s)).length, unk = list.length - known; return <p className="chart-hint">{unk ? t('{a} open now, plus {b} with hours unknown. Check before you go.', { a: known, b: unk }) : t('{a} open now.', { a: known })}</p>; })()}
      {list.length === 0 && <p className="chart-hint">{t('No grocers match. Try All, or turn off Open now only.')}</p>}
      <p className="chart-hint">{t("{n} grocers for instant noodles in {x}. Tap one for directions. Big supermarkets (Coles, Woolworths, Aldi, IGA) are in each noodle's price box.", { n: list.length, x: t(city.name) })}</p>
      <ul className="shop-list">
        {list.map((s) => (
          <li key={s.name + s.area}>
            <a href={mapsUrl(s)} target="_blank" rel="noreferrer">
              <i className="kdot" style={{ background: KIND_COLOUR[s.kind] ?? '#4A2C1A' }} />
              <span className="shop-main"><b>{label(s)}</b><span>{s.area} · {t(s.kind)}</span>{(() => { const o = openState(s); return o ? <em className={`open-tag ${o.open ? 'on' : ''}`}>{o.label}</em> : <em className="open-tag unknown">{t('Hours unknown')}</em>; })()}{s.note && <small>{s.note}</small>}</span>
              {'dist' in s && Number.isFinite((s as { dist: number }).dist) && <em>{(s as { dist: number }).dist < 10 ? (s as { dist: number }).dist.toFixed(1) : Math.round((s as { dist: number }).dist)} {t('km')}</em>}
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}
