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

const RAMEN_SHOP: Recipe = {
  title: 'Ramen-shop style',
  adds: ['1 egg', 'Corn', 'Butter', 'Nori', 'Spring onion'],
  minutes: 8,
  steps: [
    'Boil an egg 6½ min, then into cold water and peel.',
    'Cook the noodles as the pack says.',
    'Top with corn, a knob of butter, nori, spring onion and the halved egg.',
  ],
};

const CN_BRANDS = ['master kong', 'kang shi fu', 'uni-president', 'baixiang', 'jinmailang', 'tang daren', 'wei lih', 've wong', 'doll', 'a-sha', 'haidilao', 'haohuanluo'];
const cn = (n: { brand: string; origin?: string | null }) => n.origin === 'China' || n.origin === 'Taiwan' || n.origin === 'Hong Kong' || has(n.brand, ...CN_BRANDS);

const RULES: Rule[] = [
  {
    match: (n) => has(n.name, 'carbonara', 'cheese') && has(`${n.brand} ${n.name}`, 'buldak', 'fire noodle'),
    recipe: {
      title: 'Extra creamy Buldak',
      adds: ['1 cheese slice', '50 ml milk', '1 egg', 'Nori strips'],
      minutes: 8,
      steps: [
        'Boil noodles as the pack says and drain, keeping the water it tells you to.',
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
        'Boil noodles as the pack says and drain, keeping the water it tells you to.',
        'Stir-fry with the sauce 30 sec, melt the cheese slice through.',
        'Fried egg on top, zig-zag of mayo, sesame seeds.',
      ],
    },
  },
  {
    match: (n) => has(`${n.brand} ${n.name}`, 'chapagetti', 'chapaguri', 'jjajang', 'chajang', 'zha jiang', 'black bean'),
    recipe: {
      title: 'Jjapaguri-style black bean noodles',
      adds: ['Steak or Spam, diced', 'Cucumber', '1 egg', '½ pack Neoguri or chilli flakes (optional)'],
      minutes: 10,
      steps: [
        'Pan-fry diced steak or Spam till browned, set aside.',
        'Boil noodles as the pack says and drain, keeping the water it tells you to.',
        'Stir in the sauce on low heat, toss the meat back in, top with cucumber matchsticks and a fried egg.',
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
    match: (n) => has(n.name, 'bibim'),
    recipe: {
      title: 'Cold bibim noodles, loaded',
      adds: ['1 boiled egg', 'Cucumber', 'Kimchi', 'Sesame seeds'],
      minutes: 7,
      steps: [
        'Cook noodles as the pack says, then rinse in cold water till chilled.',
        'Drain well and toss with the sauce.',
        'Top with cucumber matchsticks, kimchi, a halved boiled egg and sesame seeds.',
      ],
    },
  },
  {
    match: (n) => n.origin === 'South Korea' && (n.style === 'dry' || n.style === 'stir-fry'),
    recipe: {
      title: 'Korean stir-fry noodles with cheese & egg',
      adds: ['1 egg', 'Cheese slice', 'Spring onion', 'Sesame seeds'],
      minutes: 8,
      steps: [
        'Boil noodles as the pack says and drain, keeping the water it tells you to.',
        'Stir in the sauce on low heat till glossy, melt the cheese slice through.',
        'Fried egg on top, spring onion and sesame seeds.',
      ],
    },
  },
  {
    match: (n) => has(n.name, 'yakisoba'),
    recipe: {
      title: 'Yakisoba, street-stall style',
      adds: ['Cabbage', 'Bacon or pork belly', 'Kewpie mayo', 'Pickled ginger'],
      minutes: 8,
      steps: [
        'Fry chopped cabbage and bacon 2 min.',
        'Add the cooked, drained noodles and the sauce, toss on high heat 1 min.',
        'Zig-zag of mayo and pickled ginger on top.',
      ],
    },
  },
  // Chinese, Taiwanese and Hong Kong noodles get a recipe matched to their flavour, not one recipe for all.
  { match: (n) => has(n.name, 'tonkotsu', 'raoh') && !has(n.name, 'seafood'), recipe: RAMEN_SHOP },
  {
    match: (n) => has(n.name, 'udon'),
    recipe: {
      title: 'Udon with egg & tempura',
      adds: ['1 egg', 'Spring onion', 'Shichimi chilli', 'Frozen tempura prawn (optional)'],
      minutes: 7,
      steps: [
        'Cook the udon in the soup as the pack says.',
        'Crack the egg in for the last minute and leave it to set.',
        'Top with tempura, spring onion and a shake of shichimi.',
      ],
    },
  },
  {
    match: (n) => cn(n) && (n.flavour === 'Pickled & sour' || has(n.name, 'pickled', '酸菜')),
    recipe: {
      title: 'Sour pickled-veg beef noodles, extra tangy',
      adds: ['100 g thin-sliced beef', 'Extra pickled mustard greens', 'Coriander', 'Chilli oil'],
      minutes: 8,
      steps: [
        'Boil 500 ml water with the seasoning and the pickled veg pack.',
        'Add noodles, cook 3 min, then drop in the beef slices for the last 30 sec.',
        'Top with extra pickled greens, coriander and a spoon of chilli oil.',
      ],
    },
  },
  {
    match: (n) => cn(n) && has(n.name, 'tomato'),
    recipe: {
      title: 'Tomato, egg & beef noodles',
      adds: ['1 tomato', '1 egg', '100 g thin-sliced beef', 'Spring onion'],
      minutes: 10,
      steps: [
        'Scramble the egg soft and set aside. Fry the chopped tomato 2 min till it goes saucy.',
        'Add 500 ml water and the seasoning, boil, then cook the noodles 3 min.',
        'Drop in the beef for the last 30 sec, fold the egg back in, spring onion on top.',
      ],
    },
  },
  {
    match: (n) => cn(n) && n.style === 'stir-fry',
    recipe: {
      title: 'HK-style fried noodles with ham & egg',
      adds: ['2 slices ham', '1 egg', 'Bean sprouts', 'Spring onion'],
      minutes: 7,
      steps: [
        'Boil noodles 2 min and drain well.',
        'Stir-fry ham strips and bean sprouts 1 min, add the noodles and sauce, toss on high heat.',
        'Serve with a fried egg and spring onion.',
      ],
    },
  },
  {
    match: (n) => cn(n) && n.style === 'dry' && (n.flavour === 'Spicy chilli' || has(n.name, 'chilli', 'chili', 'chongqing', 'lao gan ma')),
    recipe: {
      title: 'Chilli oil noodles with a fried egg',
      adds: ['1 egg', 'Cucumber', 'Crushed peanuts', 'Black vinegar'],
      minutes: 7,
      steps: [
        'Cook noodles as the pack says and drain well.',
        'Toss with the sauce and chilli oil, add a splash of black vinegar.',
        'Top with a crispy fried egg, cucumber matchsticks and peanuts.',
      ],
    },
  },
  {
    match: (n) => cn(n) && n.style === 'dry',
    recipe: {
      title: 'Sesame & spring onion dry noodles',
      adds: ['1 soft-boiled egg', 'Spring onion', 'Cucumber', 'Black vinegar', 'Sesame seeds'],
      minutes: 8,
      steps: [
        'Boil an egg 6½ min, then into cold water and peel.',
        'Cook noodles as the pack says, drain and toss with the sauce and a dash of black vinegar.',
        'Top with cucumber, spring onion, sesame seeds and the halved egg.',
      ],
    },
  },
  {
    match: (n) => cn(n) && (n.flavour === 'Beef' || has(n.name, 'beef')),
    recipe: {
      title: 'Noodle-shop beef noodle soup',
      adds: ['100 g thin-sliced beef', 'Bok choy', 'Pickled mustard greens', 'Coriander', 'Chilli oil'],
      minutes: 8,
      steps: [
        'Boil 500 ml water with the seasoning, add noodles and cook 3 min.',
        'Add bok choy for the last minute and the beef slices for the last 30 sec.',
        'Top with pickled greens, coriander and chilli oil to taste.',
      ],
    },
  },
  {
    match: (n) => cn(n) && n.flavour === 'Spicy chilli' && !has(n.name, 'luosifen', 'snail'),
    recipe: {
      title: 'Hot pot style mala noodle soup',
      adds: ['Fish balls', 'Enoki mushrooms', 'Bok choy', 'Tofu puffs'],
      minutes: 10,
      steps: [
        'Simmer fish balls and tofu puffs in the seasoned broth 3 min.',
        'Add noodles and enoki, cook 3 min, bok choy in for the last minute.',
        'Eat it hot pot style, straight from the pot.',
      ],
    },
  },
  {
    match: (n) => cn(n) && n.flavour === 'Seafood',
    recipe: {
      title: 'Seafood noodle soup with prawns',
      adds: ['6 prawns', 'Fish balls', 'Bok choy', 'White pepper'],
      minutes: 8,
      steps: [
        'Boil 500 ml water with the seasoning, prawns and fish balls 2 min.',
        'Add noodles and bok choy, cook 3 min.',
        'Finish with a good pinch of white pepper.',
      ],
    },
  },
  {
    match: (n) => cn(n) && n.flavour === 'Chicken',
    recipe: {
      title: 'Chicken, ginger & greens noodle soup',
      adds: ['Shredded cooked chicken', '3 slices ginger', 'Bok choy', '1 egg', 'Spring onion'],
      minutes: 8,
      steps: [
        'Boil 500 ml water with the ginger and the seasoning 2 min.',
        'Add noodles and bok choy, poach the egg in the broth, 3 min.',
        'Pile on the chicken and spring onion.',
      ],
    },
  },
  {
    match: (n) => cn(n) && n.flavour === 'Pork',
    recipe: {
      title: 'Pork & mushroom noodle soup',
      adds: ['100 g pork mince', 'Mushrooms', 'Bok choy', 'White pepper'],
      minutes: 9,
      steps: [
        'Brown the pork mince in the pot 2 min, add the mushrooms.',
        'Add 500 ml water and the seasoning, boil, then noodles and bok choy for 3 min.',
        'Finish with white pepper.',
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
    match: (n) => has(n.name, 'pork bone', 'bone soup', 'bone broth', 'tonkotsu', 'gomtang', 'seolleongtang'),
    recipe: {
      title: 'Milky bone broth noodles',
      adds: ['1 egg', 'Bok choy', 'Spring onion', 'White pepper'],
      minutes: 8,
      steps: [
        'Cook the noodles in the broth as the pack says, adding bok choy for the last minute.',
        'Poach the egg in the broth, or add a jammy egg (6½ min boil).',
        'Finish with spring onion and a pinch of white pepper.',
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
    recipe: RAMEN_SHOP,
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
