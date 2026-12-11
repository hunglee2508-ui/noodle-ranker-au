# Noodle Ranker AU 🍜

Ranks instant noodles sold in Australia by **taste**, **value for money** and **health**. Shows price, where to buy, and full nutrition per pack and per 100 g.

## Run it

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # static site in dist/ (deploy to Vercel, Netlify or GitHub Pages)
```

## How the scores work (`src/scoring.ts`)

| Score | How it's computed |
|---|---|
| Taste | Star rating out of 5 (mostly The Ramen Rater) mapped to 0-100 |
| Value | Price per 100 g, using the cheaper of the single price or the multipack price per pack. Log-scaled across the list: cheapest = 100 |
| Health | 100 minus penalties for sodium, saturated fat, energy and sugars per 100 g, plus a small bonus for protein. Loosely based on traffic-light thresholds |
| Overall | Weighted mean of the scores that exist. Weights are set by the sliders and presets |

A missing value is skipped, not counted as zero, so a gap in the data does not sink a noodle.

## Data pipeline

```
research/*.json  ──npm run data──▶  src/data/noodles.json  ──▶  app
```

- `research/a.json`, `b.json`, `c.json`: first research pass (Korean, SE Asian/Japanese, Aussie supermarket).
- `research/d-*.json`, `e-*.json`: gap-fill passes. Files merge in alphabetical order, and later files override earlier ones field by field.
- `research/z-manual.json`: your own price checks. Add one with:
  ```bash
  node scripts/set-price.mjs indomie-mi-goreng-original 0.95 --multi 5 3.80 --store Woolworths
  npm run data
  ```
- `research-queue/`: shop-catalog noodles picked for scoring (`batch-*.json`) and what research found for them (`q-batch-*.json`). `python3 scripts/promote-catalog.py` turns those into ranked records in `research/r-promoted.json`: it drops low-confidence (borrowed) ratings, skips noodles already ranked, merges the same noodle sold in other packs or shops, and bounds sodium and energy. Then run `npm run data && npm run catalog`.
- `npm run data` prints a coverage report and lists every noodle still missing a price, nutrition or a rating.

Every record has `price_source`, `nutrition_source`, `rating_source` and a `confidence` flag (shown in the app).

## Known data limits

- Coles and Woolworths mostly list multipacks, and their pages hide prices from scrapers. Many single-pack prices come from Asian grocers, IGA or price trackers.
- Some nutrition comes from NZ, UK or Asian labels when the AU label wasn't findable. The notes field says which.
- Spice level and vegetarian flags are judgment calls, not sourced.

## Roadmap ideas

- [ ] Price tracker: scheduled job that refreshes prices (check each retailer's terms first; prefer official or partner APIs)
- [ ] User ratings: Supabase or Firebase table, average them with the Ramen Rater score
- [ ] Barcode scan: `BarcodeDetector` API, then look up by EAN in Open Food Facts
- [ ] "Specials this week" badge (Coles/Woolies half-price cycle)
- [ ] Cost per meal with add-ons (egg, spring onion, cheese)
- [ ] PWA: installable on a phone, works offline in the shop

## Stack

Vite, React 18, TypeScript, Recharts. No backend: the data ships as a static JSON file.
