import type { ScoredNoodle } from './types';
import type { Product } from './components/CatalogView';

export interface Mood {
  id: string;
  label: string;
  emoji: string;
  blurb: string;
  tags: string[]; // which reels to show
  ranked: (n: ScoredNoodle) => boolean;
  catalog: (p: Product) => boolean;
}

const CHINESE_BRANDS = ['Master Kong', 'Uni-President', 'Baixiang', 'Jinmailang', 'Tang Daren', 'Wei Lih', 'Doll', 'Haidilao', 'Haohuanluo', 'Luobawang', 'Man Xiao Bao', 'Tian Xiao Hua', 'Cai Lin Ji', 'Ve Wong', 'Unif', 'TTL', 'Zhazhahui'];
const KOREAN_BRANDS = ['Nongshim', 'Samyang', 'Ottogi', 'Paldo', 'Pulmuone', 'Assi', 'Yopokki'];
const low = (s: string | null | undefined) => (s ?? '').toLowerCase();
const nameHas = (s: string, ...w: string[]) => w.some((x) => low(s).includes(x));

export const MOODS: Mood[] = [
  {
    id: 'chinese', label: 'Chinese', emoji: '🥢', blurb: 'Kang Shi Fu, Tang Daren, luosifen and co.', tags: ['chinese'],
    ranked: (n) => ['China', 'Taiwan', 'Hong Kong'].includes(n.origin),
    catalog: (p) => CHINESE_BRANDS.includes(p.brand) || ['China', 'Taiwan', 'Hong Kong'].includes(p.origin ?? ''),
  },
  {
    id: 'korean', label: 'Korean', emoji: '🇰🇷', blurb: 'Shin, Jin Ramen, Chapagetti, Buldak.', tags: ['korean', 'shin', 'jjajang'],
    ranked: (n) => n.origin === 'South Korea',
    catalog: (p) => KOREAN_BRANDS.includes(p.brand),
  },
  {
    id: 'spicy', label: 'Spicy', emoji: '🌶️', blurb: 'Sweat a bit.', tags: ['spicy', 'buldak'],
    ranked: (n) => n.spice >= 2,
    catalog: (p) => nameHas(p.name, 'spicy', 'hot', 'buldak', 'fire', '2x', 'mala', 'chilli', 'chili'),
  },
  {
    id: 'cheesy', label: 'Cheesy', emoji: '🧀', blurb: 'Carbonara, cheese ramen, rapokki.', tags: ['cheesy'],
    ranked: (n) => n.flavour === 'Cheese & creamy',
    catalog: (p) => nameHas(p.name, 'cheese', 'carbonara', 'cream'),
  },
  {
    id: 'japanese', label: 'Japanese', emoji: '🍥', blurb: 'Cup Noodle, tonkotsu, yakisoba.', tags: ['japanese', 'nissin'],
    ranked: (n) => n.origin === 'Japan',
    catalog: (p) => ['Nissin', 'Myojo', 'Marutai', 'Sapporo Ichiban', 'Maruchan', 'Acecook', 'Daisho', 'Itsuki'].includes(p.brand),
  },
  {
    id: 'thai', label: 'Thai & tom yum', emoji: '🍋', blurb: 'Mama, tom yum, laksa.', tags: ['thai', 'mama'],
    ranked: (n) => ['Thailand', 'Malaysia', 'Singapore'].includes(n.origin) || n.flavour === 'Tom yum',
    catalog: (p) => ['Mama', 'Wai Wai', 'Yum Yum', 'MyKuali', 'Prima Taste', 'Koka'].includes(p.brand) || nameHas(p.name, 'tom yum', 'tom yam', 'laksa'),
  },
  {
    id: 'indonesian', label: 'Mi goreng', emoji: '🍳', blurb: 'Indomie and friends.', tags: ['indonesian', 'indomie'],
    ranked: (n) => n.origin === 'Indonesia' || n.style === 'dry',
    catalog: (p) => ['Indomie', 'Mi Sedaap', 'Ibumie'].includes(p.brand) || nameHas(p.name, 'goreng'),
  },
  {
    id: 'soup', label: 'Soupy', emoji: '🍜', blurb: 'Warm bowl, slurp it.', tags: ['shin', 'japanese', 'chinese'],
    ranked: (n) => n.style === 'soup',
    catalog: (p) => nameHas(p.name, 'soup', 'broth', 'tonkotsu', 'ramyun'),
  },
  {
    id: 'cheap', label: 'Under $1', emoji: '💸', blurb: 'Broke-student approved.', tags: ['indomie', 'recipe'],
    ranked: (n) => n.scores.unitPrice != null && n.scores.unitPrice <= 1,
    catalog: (p) => p.offers.some((o) => o.price_aud / o.count <= 1),
  },
];

export const moodById = (id: string) => MOODS.find((m) => m.id === id) ?? MOODS[0];
