/** Forgiving search: brand nicknames, Chinese/Korean names, and small typos ("indomi", "buldack"). */

export const ALIASES: Record<string, string> = {
  'master kong': 'kang shi fu kangshifu ksf 康师傅 康師傅 캉스푸',
  'uni-president': 'tong yi tongyi unified 统一 統一',
  baixiang: 'white elephant bai xiang 白象',
  jinmailang: 'jml 今麦郎',
  'tang daren': '汤达人 湯達人',
  nongshim: 'nong shim 농심 农心 shin ramyun 辛拉面 신라면 辛ラーメン',
  samyang: '삼양 三养 buldak bulldak fire noodle 火鸡面 불닭',
  ottogi: 'otoki 오뚜기 不倒翁 jin ramen 진라면',
  paldo: '팔도 八道 jjajang 짜장',
  'wei lih': 'weilih 维力 維力',
  indomie: 'indo mie 印尼面 營多 mi goreng',
  nissin: '日清 cup noodle 合味道',
  mama: '妈妈面 mama',
  haidilao: '海底捞',
  haohuanluo: '好欢螺 luosifen 螺蛳粉',
  doll: '公仔面 公仔',
  'mi sedaap': 'sedap',
  maggi: '美极 2 minute',
};
const KEYWORDS: Record<string, string> = {
  '牛肉': 'beef', '鸡': 'chicken', '雞': 'chicken', '辣': 'spicy hot', '芝士': 'cheese', '起司': 'cheese', '치즈': 'cheese',
  '海鲜': 'seafood', '海鮮': 'seafood', '酸菜': 'pickled', '猪骨': 'pork bone', '冬阴功': 'tom yum', '咖喱': 'curry',
  '매운': 'spicy', '라면': 'ramen ramyun', '짬뽕': 'jjamppong', 'thịt bò': 'beef', 'gà': 'chicken', 'cay': 'spicy', 'tôm': 'shrimp prawn',
};

const norm = (s: string) => s.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[^\p{L}\p{N}\s]/gu, ' ');

/** Expand a query with known keyword translations. */
function expand(q: string) {
  let out = q.toLowerCase();
  for (const [k, v] of Object.entries(KEYWORDS)) if (out.includes(k)) out += ` ${v}`;
  return norm(out);
}

function lev(a: string, b: string, max: number) {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    let best = i;
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      best = Math.min(best, cur[j]);
    }
    if (best > max) return max + 1;
    prev = cur;
  }
  return prev[b.length];
}

/** Text a noodle can be found by. */
export function haystack(brand: string, name: string, extra = '') {
  return norm(`${brand} ${ALIASES[brand.toLowerCase().replace(/\s*\(.*\)/, '')] ?? ''} ${name} ${extra}`);
}

/** Does this text match the query? Every query word must appear, allowing a typo or two in longer words. */
export function fuzzyMatch(hay: string, query: string): boolean {
  const q = expand(query).trim();
  if (!q) return true;
  if (hay.includes(q)) return true;
  // CJK / Hangul: plain substring on the original query.
  if (/[぀-鿿가-힯]/.test(query) && hay.includes(query.toLowerCase().trim())) return true;
  const words = hay.split(/\s+/).filter(Boolean);
  const raw = norm(query).split(/\s+/).filter(Boolean);
  // Keyword translations found in the typed query. Matched before accents are stripped, so
  // Vietnamese "gà" still means chicken even though the word left to check is plain "ga".
  const typed = query.toLowerCase();
  const hits = Object.entries(KEYWORDS).filter(([k]) => typed.includes(k));
  return raw.every((w) => {
    if (hay.includes(w)) return true;
    const ext = expand(w).split(/\s+/).filter(Boolean);
    if (ext.some((x) => hay.includes(x))) return true;
    for (const [k, v] of hits) if (norm(k).split(/\s+/).includes(w) && v.split(' ').some((x) => hay.includes(x))) return true;
    if (w.length < 4) return false;
    const max = w.length >= 7 ? 2 : 1;
    return words.some((h) => lev(w, h.slice(0, w.length + max), max) <= max);
  });
}

/** Closest known word to what was typed, for "Did you mean…". */
export function suggest(query: string, vocabulary: string[]): string | null {
  const q = norm(query).trim();
  if (q.length < 3) return null;
  let best: string | null = null, bestD = 4;
  for (const v of vocabulary) {
    const d = lev(q, norm(v), 3);
    if (d < bestD && d > 0) { bestD = d; best = v; }
  }
  return best;
}
