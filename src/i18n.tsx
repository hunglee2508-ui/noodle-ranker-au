import { RECIPE_TR } from './recipes-i18n';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';

import { localizeNoodles } from './localize';

export type Lang = 'en' | 'zh' | 'vi' | 'ko' | 'ja';
export const LANGS: { id: Lang; label: string }[] = [
  { id: 'en', label: 'English' },
  { id: 'zh', label: '中文' },
  { id: 'vi', label: 'Tiếng Việt' },
  { id: 'ko', label: '한국어' },
  { id: 'ja', label: '日本語' },
];

type Dict = Record<string, string>;
// Keys are the English text. Missing keys fall back to English. {n} and {x} are filled in.
// Other languages live in their own files and load only when picked, so English users don't download them.
const DICTS: Partial<Record<Lang, Dict>> = { en: { Cheapest_badge: 'Cheapest' } };
let JA_RECIPES: Dict = {};
const LOADERS: Record<Exclude<Lang, 'en'>, () => Promise<void>> = {
  zh: () => import('./i18n-zh.json').then((m) => { DICTS.zh = m.default as Dict; }),
  vi: () => import('./i18n-vi.json').then((m) => { DICTS.vi = m.default as Dict; }),
  ko: () => import('./i18n-ko.json').then((m) => { DICTS.ko = m.default as Dict; }),
  ja: () => Promise.all([import('./i18n-ja.json'), import('./recipes-ja.json')]).then(([d, r]) => { DICTS.ja = d.default as Dict; JA_RECIPES = r.default as Dict; }),
};
/** Make sure a language's words are loaded (instant for English or once loaded). */
export function loadLang(l: Lang): Promise<void> {
  return l === 'en' || DICTS[l] ? Promise.resolve() : LOADERS[l]().catch(() => { /* offline: fall back to English */ });
}

function pickDefault(): Lang {
  try { const s = localStorage.getItem('noodle-lang') as Lang | null; if (s && LANGS.some((x) => x.id === s)) return s; } catch { /* ignore */ }
  const n = (navigator.language || 'en').toLowerCase();
  return n.startsWith('zh') ? 'zh' : n.startsWith('vi') ? 'vi' : n.startsWith('ko') ? 'ko' : n.startsWith('ja') ? 'ja' : 'en';
}

let current: Lang = typeof window !== 'undefined' ? pickDefault() : 'en';
/** The language the app starts in (load it before the first render). */
export const startLang = () => current;

/** Translate English UI text. Use outside React too (reads the current language). */
export function t(en: string, vars?: Record<string, string | number>): string {
  let s = DICTS[current]?.[en] ?? (en === 'Cheapest_badge' ? 'Cheapest' : en);
  if (vars) for (const [k, v] of Object.entries(vars)) s = s.replace(`{${k}}`, String(v));
  return s;
}

/** Translate recipe text (titles, ingredients, steps). */
export function rt(en: string): string {
  if (current === 'en') return en;
  if (current === 'ja') return JA_RECIPES[en] ?? en;
  return RECIPE_TR[en]?.[current] ?? en;
}

const LANG_FONTS: Partial<Record<Lang, string>> = {
  zh: 'family=ZCOOL+QingKe+HuangYou&family=Noto+Sans+SC:wght@400;700;900',
  ko: 'family=Black+Han+Sans&family=Noto+Sans+KR:wght@400;700;900',
  vi: 'family=Be+Vietnam+Pro:wght@400;600;700;800;900',
  ja: 'family=Noto+Sans+JP:wght@400;700;900',
};

const Ctx = createContext<{ lang: Lang; setLang: (l: Lang) => void }>({ lang: current, setLang: () => {} });

export function LangProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(current);
  current = lang;
  localizeNoodles(lang);
  useEffect(() => {
    document.documentElement.lang = lang === 'zh' ? 'zh-Hans' : lang;
    try { localStorage.setItem('noodle-lang', lang); } catch { /* ignore */ }
    // Load this language's heading and body fonts only when someone picks it.
    const fam = LANG_FONTS[lang];
    if (fam && !document.getElementById(`font-${lang}`)) {
      const l = document.createElement('link');
      l.id = `font-${lang}`; l.rel = 'stylesheet';
      l.href = `https://fonts.googleapis.com/css2?${fam}&display=swap`;
      document.head.appendChild(l);
    }
  }, [lang]);
  // Switching language: fetch its words first, then swap, so nothing flashes in English.
  const setLang = (l: Lang) => { loadLang(l).then(() => setLangState(l)); };
  return <Ctx.Provider value={{ lang, setLang }}>{children}</Ctx.Provider>;
}

/** Re-render on language change and get t(). */
export function useLang() {
  const c = useContext(Ctx);
  return { ...c, t };
}
