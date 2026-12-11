import { t } from '../i18n';
import compare from '../data/compare.json';

/** Newest date any online price was checked (YYYY-MM-DD). Moves on by itself after each price check. */
export const LAST_CHECK = (() => {
  let m = '';
  for (const rows of Object.values(compare as Record<string, { checked?: string | null }[]>))
    for (const r of rows) if (r.checked && r.checked > m) m = r.checked;
  return m;
})();

const lang = () => {
  const l = (typeof document !== 'undefined' && document.documentElement.lang) || 'en-AU';
  return l === 'en' ? 'en-AU' : l;
};
const toDate = (d: string) => {
  const [y, mo, day] = d.slice(0, 10).split('-').map(Number);
  return y && mo && day ? new Date(y, mo - 1, day) : null;
};
const DMY: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short', year: 'numeric' };

/** "11 Dec 2026" (with the year, so an old screenshot or a stale price can't pass for today's). */
export function dayMonth(d: string) {
  const x = toDate(d);
  if (!x) return '';
  try { return x.toLocaleDateString(lang(), DMY); } catch { return `${x.getDate()}/${x.getMonth() + 1}/${x.getFullYear()}`; }
}

/** "8–11 Dec 2026" for a spread of dates, or one date when they're all the same day. */
export function dateSpan(a: string, b: string) {
  if (a.slice(0, 10) === b.slice(0, 10)) return dayMonth(a);
  const x = toDate(a), y = toDate(b);
  if (!x || !y) return dayMonth(b || a);
  try {
    const f = new Intl.DateTimeFormat(lang(), DMY) as Intl.DateTimeFormat & { formatRange?: (p: Date, q: Date) => string };
    if (f.formatRange) return f.formatRange(x, y);
  } catch { /* fall through */ }
  return `${dayMonth(a)} – ${dayMonth(b)}`;
}

/**
 * Small line under a price list: these are online prices, and the dates they were checked; the shelf
 * may differ. Built from the rows' own dates, so it never claims a newer check than the rows show.
 */
export default function PriceNote({ dates }: { dates?: (string | null | undefined)[] }) {
  const own = (dates ?? []).filter((d): d is string => !!d).map((d) => d.slice(0, 10)).sort();
  const when = own.length ? dateSpan(own[0], own[own.length - 1]) : dates ? '' : dayMonth(LAST_CHECK);
  return (
    <p className="price-note">
      {when ? t('Online price, checked {d}. In-store may differ.', { d: when }) : t('Online price. In-store may differ.')}
    </p>
  );
}
