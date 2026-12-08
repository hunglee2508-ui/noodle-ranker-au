import shops from '../data/shops.json';
import type { Shop } from '../types';

const mapsUrl = (s: Shop) =>
  `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${s.name} ${s.area}`)}`;

export default function ShopsView() {
  const list = shops as Shop[];
  const kinds = [...new Set(list.map((s) => s.kind))];
  return (
    <div className="shops">
      <p className="chart-hint">Sydney Asian grocers worth hitting for noodles. Tap one to open Google Maps.</p>
      {kinds.map((k) => (
        <section key={k}>
          <h4>{k}</h4>
          <ul>
            {list.filter((s) => s.kind === k).map((s) => (
              <li key={s.name}>
                <a href={mapsUrl(s)} target="_blank" rel="noreferrer">
                  <b>{s.name}</b>
                  <span>{s.area}</span>
                  <small>{s.note}</small>
                </a>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
