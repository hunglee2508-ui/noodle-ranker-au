// Easy upgrades for instant noodles, matched to a noodle by brand, style and flavour.
// Home-cook tested combos; quantities are for one pack.

export interface Recipe {
  title: string;
  adds: string[]; // what to buy / grab from the fridge
  minutes: number;
  steps: string[];
}

interface Rule {
  match: (n: { brand: string; name: string; style?: string | null; flavour?: string | null; origin?: string | null }) => boolean;
  recipe: Recipe;
}

const has = (s: string, ...words: string[]) => words.some((w) => s.toLowerCase().includes(w));

const RULES: Rule[] = [
  {
    match: (n) => has(n.name, 'carbonara', 'cheese') && has(`${n.brand} ${n.name}`, 'buldak', 'samyang'),
    recipe: {
      title: 'Extra creamy Buldak',
      adds: ['1 cheese slice', '50 ml milk', '1 egg', 'Nori strips'],
      minutes: 8,
      steps: [
        'Boil noodles 5 min, drain but keep about 3 tbsp of the water.',
        'Back on low heat: add sauce, milk and cheese slice, stir till glossy.',
        'Top with a jammy egg (6½ min boil) and nori.',
      ],
    },
  },
  {
    match: (n) => has(`${n.brand} ${n.name}`, 'buldak', 'samyang 2x', 'fire noodle'),
    recipe: {
      title: 'Buldak, tamed with mayo & egg',
      adds: ['1 egg', 'Kewpie mayo', 'Cheese slice', 'Sesame seeds'],
      minutes: 8,
      steps: [
        'Boil noodles 5 min, drain leaving 2 tbsp water.',
        'Stir-fry with the sauce 30 sec, melt the cheese slice through.',
        'Fried egg on top, zig-zag of mayo, sesame seeds.',
      ],
    },
  },
  {
    match: (n) => has(`${n.brand} ${n.name}`, 'chapagetti', 'jjajang', 'chajang', 'zha jiang', 'black bean'),
    recipe: {
      title: 'Jjapaguri-style black bean noodles',
      adds: ['Steak or Spam, diced', 'Cucumber', '1 egg', '½ pack Neoguri or chilli flakes (optional)'],
      minutes: 10,
      steps: [
        'Pan-fry diced steak or Spam till browned, set aside.',
        'Boil noodles 4 min, drain leaving 6 tbsp water, stir in the sauce on low heat.',
        'Toss the meat back in, top with cucumber matchsticks and a fried egg.',
      ],
    },
  },
  {
    match: (n) => (n.origin === 'South Korea' || has(n.brand, 'nongshim', 'ottogi', 'paldo', 'samyang')) && (n.style ?? 'soup') === 'soup',
    recipe: {
      title: 'Budae-jjigae shortcut (army stew)',
      adds: ['3 slices Spam', '1 sausage', 'Kimchi', '1 cheese slice', '1 egg', 'Spring onion'],
      minutes: 10,
      steps: [
        'Bring 550 ml water to boil with the soup base, kimchi, sliced Spam and sausage.',
        'Add noodles, cook 4 min. Crack the egg in for the last minute.',
        'Cheese slice on top, spring onion, eat straight from the pot.',
      ],
    },
  },
  {
    match: (n) => (n.style === 'dry') || has(n.name, 'mi goreng', 'goreng'),
    recipe: {
      title: 'Mi goreng, done properly',
      adds: ['1 egg', 'Spring onion', 'Sambal oelek', 'Cucumber'],
      minutes: 6,
      steps: [
        'Boil noodles 3 min, drain completely.',
        'Toss with all the sachets (oil, kecap, chilli, crispy shallots on top).',
        'Add a crispy-edged fried egg, sliced spring onion, a dab of sambal and cucumber on the side.',
      ],
    },
  },
  {
    match: (n) => n.flavour === 'Tom yum' || has(n.name, 'tom yum', 'tom yam'),
    recipe: {
      title: 'Creamy tom yum noodle soup',
      adds: ['6 prawns', 'Mushrooms', '2 tbsp evaporated milk', 'Lime', 'Coriander'],
      minutes: 8,
      steps: [
        'Boil 450 ml water with the paste, prawns and sliced mushrooms 2 min.',
        'Add noodles, cook 2 min. Take off the heat and stir in the milk.',
        'Squeeze of lime and coriander on top.',
      ],
    },
  },
  {
    match: (n) => n.flavour === 'Curry & laksa' || has(n.name, 'laksa', 'curry'),
    recipe: {
      title: 'Loaded laksa bowl',
      adds: ['Tofu puffs', 'Bean sprouts', 'Fish balls', '1 boiled egg'],
      minutes: 9,
      steps: [
        'Simmer the paste in water with tofu puffs and fish balls 3 min.',
        'Add noodles and cook as the pack says.',
        'Top with raw bean sprouts and a halved boiled egg.',
      ],
    },
  },
  {
    match: (n) => has(n.name, 'luosifen', 'snail'),
    recipe: {
      title: 'Luosifen, the full send',
      adds: ['1 fried egg', 'Extra peanuts', 'Bok choy', 'Open windows'],
      minutes: 15,
      steps: [
        'Boil the rice noodles 10 min (they are thick), drain.',
        'Make the broth with the soup pack, add bok choy for 1 min.',
        'Add noodles, all toppings, plus a fried egg. Ventilate the room.',
      ],
    },
  },
  {
    match: (n) => (n.origin === 'China' || n.origin === 'Taiwan' || n.origin === 'Hong Kong' || has(n.brand, 'master kong', 'kang', 'uni-president', 'baixiang', 'jinmailang', 'tang daren', 'wei lih', 'doll')),
    recipe: {
      title: 'Spam, egg & bok choy noodle soup',
      adds: ['3 slices Spam', '1 egg', 'Bok choy', 'Spring onion', 'Dash of chilli oil'],
      minutes: 8,
      steps: [
        'Pan-fry the Spam slices till crispy, 1 min each side.',
        'Boil noodles with the seasoning 3 min, add bok choy for the last minute and poach the egg in the broth.',
        'Top with the Spam, spring onion and chilli oil.',
      ],
    },
  },
  {
    match: (n) => n.origin === 'Japan' || has(n.brand, 'nissin', 'myojo', 'marutai', 'sapporo'),
    recipe: {
      title: 'Ramen-shop style',
      adds: ['1 egg', 'Corn', 'Butter', 'Nori', 'Spring onion'],
      minutes: 8,
      steps: [
        'Boil an egg 6½ min, then into cold water and peel.',
        'Cook the noodles as the pack says.',
        'Top with corn, a knob of butter, nori, spring onion and the halved egg.',
      ],
    },
  },
  {
    match: () => true,
    recipe: {
      title: 'Egg-drop & dumpling upgrade',
      adds: ['1 egg', '4 frozen dumplings', 'Spinach', 'Sesame oil'],
      minutes: 8,
      steps: [
        'Boil frozen dumplings in the water 3 min before the noodles go in.',
        'Add noodles and seasoning, cook 2–3 min, throw in spinach.',
        'Pour in a beaten egg while stirring slowly, finish with sesame oil.',
      ],
    },
  },
];

export function recipeFor(n: Parameters<Rule['match']>[0]): Recipe {
  return RULES.find((r) => r.match(n))!.recipe;
}
