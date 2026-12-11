import { t } from '../i18n';
import compare from '../data/compare.json';

/** Newest date any online price was checked (YYYY-MM-DD). Moves on by itself after each price check. */
export const LAST_CHECK = (() => {
  let m = '';
  for (const rows of Object.values(compare as Record<string, { checked?: string | null }[]>))
    for (const r of rows) if (r.checked && r.checked > m) m = r.checked;
  return m;
})();

export function dayMonth(d: string) {
  const [y, mo, day] = d.slice(0, 10).split('-').map(Number);
  if (!y || !mo || !day) return '';
  const lang = (typeof document !== 'undefined' && document.documentElement.lang) || 'en-AU';
  try {
    return new Date(y, mo - 1, day).toLocaleDateString(lang === 'en' ? 'en-AU' : lang, { day: 'numeric', month: 'short' });
  } catch {
    return `${day}/${mo}`;
  }
}

/** Small line under a price list: these are online prices, as last checked; the shelf may differ. */
export default function PriceNote({ dates }: { dates?: (string | null | undefined)[] }) {
  const own = (dates ?? []).filter((d): d is string => !!d).sort().pop();
  const when = dayMonth(own ?? LAST_CHECK);
  return (
    <p className="price-note">
      {when ? t('Online price, checked {d}. In-store may differ.', { d: when }) : t('Online price. In-store may differ.')}
    </p>
  );
}
