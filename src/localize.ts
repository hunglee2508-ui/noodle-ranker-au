// Swap noodle names into the picked language, in place, so every screen shows them.
// The English names stay on brand_en / name_en for search and as a subtitle.
import raw from './data/noodles.json';
import namesJa from './data/names-ja.json';

const JA = namesJa as Record<string, { brand: string; name: string }>;

type L = 'en' | 'zh' | 'vi' | 'ko' | 'ja';
interface Named { id: string; brand: string; name: string; brand_en?: string; name_en?: string; brand_i18n?: Partial<Record<L, string>>; name_i18n?: Partial<Record<L, string>> }

/** Shown English name: the brand is already printed above it and the pack count is in the price, so drop both from the name. */
export function tidyName(brand: string, name: string): string {
  const b = brand.replace(/\s*\(.*\)\s*/, '').trim();
  // Brand alias in brackets, e.g. "Master Kong (Kang Shi Fu)": the name may start with either.
  const alias = (brand.match(/\(([^)]*)\)/)?.[1] ?? '').trim();
  // The Chinese/Japanese/Korean name in brackets repeats the English one, so drop it here.
  let out = name.replace(/\s*\([^)]*[\u3040-\u30ff\u4e00-\u9fff\uac00-\ud7af][^)]*\)/g, '').trim();
  // "Fantastic Noodles ..." is the range name, so it stays whole.
  for (const pre of [b, alias]) {
    if (pre && !/[\u3040-\u30ff\u4e00-\u9fff\uac00-\ud7af]/.test(pre) && out.toLowerCase().startsWith(pre.toLowerCase() + ' ') && !/^noodles\s/i.test(out.slice(pre.length + 1))) { out = out.slice(pre.length + 1); break; }
  }
  out = out.replace(/\s+\d+\s*(?:-\s*)?(?:serve\s+)?(?:pack|pk)$/i, '');
  return out.trim() || name;
}

/** Brand as shown: "Ottogi (Otoki)" reads "Ottogi". The bracketed alias stays on brand_en for search. */
export function shownBrand(brand: string): string {
  return brand.replace(/\s*\([^)]*\)\s*/g, ' ').replace(/\s+/g, ' ').trim() || brand;
}

export function localizeNoodles(lang: L) {
  for (const n of raw as Named[]) {
    n.brand_en ??= n.brand;
    n.name_en ??= n.name;
    const ja = lang === 'ja' ? JA[n.id] : undefined;
    n.brand = ja?.brand || (lang !== 'en' && lang !== 'ja' && n.brand_i18n?.[lang]) || shownBrand(n.brand_en);
    n.name = ja?.name || (lang !== 'en' && lang !== 'ja' && n.name_i18n?.[lang]) || tidyName(n.brand_en, n.name_en);
  }
}
