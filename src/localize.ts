// Swap noodle names into the picked language, in place, so every screen shows them.
// The English names stay on brand_en / name_en for search and as a subtitle.
import raw from './data/noodles.json';
import namesJa from './data/names-ja.json';

const JA = namesJa as Record<string, { brand: string; name: string }>;

type L = 'en' | 'zh' | 'vi' | 'ko' | 'ja';
interface Named { id: string; brand: string; name: string; brand_en?: string; name_en?: string; brand_i18n?: Partial<Record<L, string>>; name_i18n?: Partial<Record<L, string>> }

export function localizeNoodles(lang: L) {
  for (const n of raw as Named[]) {
    n.brand_en ??= n.brand;
    n.name_en ??= n.name;
    const ja = lang === 'ja' ? JA[n.id] : undefined;
    n.brand = ja?.brand || (lang !== 'en' && lang !== 'ja' && n.brand_i18n?.[lang]) || n.brand_en;
    n.name = ja?.name || (lang !== 'en' && lang !== 'ja' && n.name_i18n?.[lang]) || n.name_en;
  }
}
