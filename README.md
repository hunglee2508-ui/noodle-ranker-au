# Noodle Ranker AU 🍜

[![CI](https://github.com/hunglee2508-ui/noodle-ranker-au/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/hunglee2508-ui/noodle-ranker-au/actions/workflows/ci.yml)

**Live:** https://noodle-ranker-au.pages.dev

A mobile-first web app that ranks the instant noodles sold in Australia by **taste**, **value** and **health**, and shows where to buy each one and what it costs.

<p>
  <img src="docs/screenshots/home.png" alt="Home screen" width="200">
  <img src="docs/screenshots/noodle-page.png" alt="Noodle details page" width="200">
  <img src="docs/screenshots/shops-map.png" alt="Map of Asian grocers" width="200">
  <img src="docs/screenshots/scanner.png" alt="Scan a packet sheet" width="200">
</p>

## Why I built it

I was eating instant noodles late one night, wondering which one to try next. Normally you just walk into a shop and guess, with no idea whether a packet is any good or worth the price. I wanted an app that shows what the shops near me actually sell, ranked best to worst, so I can decide before I even leave the house.

The info was scattered: reviews on one site, prices on another, nutrition on the back of the packet, and supermarket sites don't show what Asian grocers stock. Noodle Ranker puts taste, price, nutrition and nearby shops on one screen.

**Who it's for:** uni students, gamers and streamers, and anyone who wants a quick, cheap feed without guessing in the aisle.

## Core features

| Feature | What it does | How it works |
|---|---|---|
| **Search** | Find a noodle by name, brand, flavour or country. Forgives typos ("indomi", "buldack") and understands Chinese, Korean and Vietnamese names | Runs in the browser over the bundled noodle data: brand aliases, keyword translations and Levenshtein distance (`src/search.ts`) |
| **Barcode scan** | Point the camera at a packet and jump to that noodle | Native `BarcodeDetector` where the browser has it, ZXing as a fallback. The barcode is looked up in the phone's cache, then the community list (D1), then the Open Food Facts API, and the name is matched to the ranked list. Scans with no signal are queued and looked up later (`src/components/ScanSheet.tsx`, `src/scancache.ts`) |
| **Shop finder** | Map of 149 Asian grocers and supermarkets across 12 Australian cities, sorted by distance, with opening hours | Leaflet with OpenStreetMap tiles, the browser Geolocation API, distance sorting on the device (`src/components/ShopsView.tsx`) |
| **Noodle details** | Score breakdown, prices at each shop, full nutrition per pack and per 100 g, cooking steps | Scores computed in `src/scoring.ts`; every record carries its price, nutrition and rating source plus a confidence flag |

**Numbers:** 240 ranked noodles, about 900 products in the shop catalogue, 149 shops.

### Other features

- **Accounts and sync:** email and password or Google sign-in; saved noodles, ratings and diary sync across phones.
- **Price alerts:** opt-in Web Push when a saved noodle goes on special, drops 5% or more, or hits a price you set. Quiet hours hold alerts until 8 am.
- **Works offline:** installable PWA; the whole app and its data load with no signal.
- **Community:** rate noodles, add a missing noodle by barcode, follow friends, report bad posts (with an admin moderation queue).
- **Daily games:** Noodle-dle, Face-off and Higher or lower, plus a daily streak.
- **5 languages:** English, Chinese, Vietnamese, Korean and Japanese.

## Tech stack

| Layer | Tech | Why |
|---|---|---|
| Frontend | React 18, TypeScript, Vite | Component UI with type checking; Vite gives fast builds and code splitting |
| Charts, map, scan | Recharts, Leaflet, ZXing | Small, well-known libraries for the price chart, shop map and barcode fallback |
| Hosting | Cloudflare Pages | Free static hosting on a global CDN, with server code in the same project |
| Backend | Cloudflare Pages Functions (TypeScript) | One file per API route under `functions/api/`; no server to run or patch |
| Database | Cloudflare D1 (SQLite) | Relational, free tier, bound straight into the functions as `env.DB` |
| Offline | Service worker (`public/sw.js`) | Caches the app, data and photos so it works in a shop with no signal |
| Push | Web Push with VAPID, signed with Web Crypto | No third-party push service needed |
| Scheduled jobs | GitHub Actions | Weekly price snapshot and timed push alerts |
| Data pipeline | Node.js scripts | Merge hand-researched JSON into the files the app ships |
| Tests and CI | Vitest, GitHub Actions | Unit tests for the logic that's easiest to get wrong; type-check, tests and build run on every push |

## Architecture

```mermaid
flowchart LR
  subgraph Phone["Phone browser (PWA)"]
    UI["React app<br/>search, scoring, map"]
    SW["Service worker<br/>offline cache + push"]
    LS[("localStorage<br/>saved noodles, streak")]
  end

  subgraph CF["Cloudflare Pages"]
    Static["Static files<br/>app + noodle data JSON"]
    API["Pages Functions<br/>/api/*"]
    DB[("D1 database<br/>SQLite")]
  end

  GH["GitHub Actions<br/>scheduled jobs"]
  OFF["Open Food Facts API"]
  OSM["OpenStreetMap tiles"]
  Google["Google Sign-In"]
  PushSvc["Browser push service"]

  UI <--> LS
  UI -- "load app + data" --> SW --> Static
  UI -- "JSON + session cookie" --> API
  API <--> DB
  UI -- "barcode lookup" --> OFF
  UI -- "map tiles" --> OSM
  UI -- "Google ID token" --> API
  API -- "check token signature" --> Google
  GH -- "GitHub OIDC token" --> API
  API -- "VAPID-signed wake-up" --> PushSvc --> SW
  SW -- "what should I show?" --> API
```

### How the frontend talks to the backend

- **Noodle data is static.** Rankings, prices, nutrition and shops are JSON files bundled into the app at build time. Search, scoring and filtering all run on the phone, so browsing needs no server calls and works offline.
- **Personal and community data go through the API.** The app calls `fetch('/api/...')` with JSON. The server knows who you are from an `HttpOnly` session cookie. Examples: `POST /api/login`, `GET /api/data` (your synced data), `POST /api/ratings`, `GET /api/submissions?barcode=…`.
- **Local first.** Everything you save is written to `localStorage` straight away. If you're signed in, `PUT /api/data` saves a copy to your account 1.5 s after your last change.
- **Push alerts carry no payload.** The server sends an empty, VAPID-signed wake-up to the push service. The service worker wakes, calls `POST /api/push/latest`, and shows the message stored for that phone. The message text never passes through the push service.

## Data design

### 1. Noodle data (built before deploy)

```
research/*.json      ── npm run data ──▶    src/data/noodles.json  (240 ranked noodles)
research/cat-*.json  ── npm run catalog ──▶ src/data/catalog.json  (shop listings, ~900 products)
research/checks/price-checks.json  ── applied last: price rechecks, dead listings dropped
research/extra/      heat, diet flags, cooking steps and photo fixes, read by both scripts
research/queue/      catalogue noodles waiting to be ranked (scripts/promote-catalog.py)
```

- Research files merge in alphabetical order; later files override earlier ones field by field.
- Every record keeps `price_source`, `nutrition_source`, `rating_source` and a `confidence` flag, shown in the app.
- A missing value is skipped in scoring, never counted as zero.
- A weekly GitHub Action (`weekly-prices.yml`) snapshots prices into `history/` so the price-history chart fills in.

### 2. Scoring (`src/scoring.ts`)

| Score | How it's computed |
|---|---|
| Taste | Star rating out of 5 (mostly The Ramen Rater) mapped to 0-100 |
| Value | Price per 100 g, log-scaled across the list: cheapest = 100 |
| Health | 100 minus penalties for sodium, saturated fat, energy and sugars per 100 g, small bonus for protein |
| Overall | Weighted mean of the scores that exist; the user can change the weights |

### 3. Database (Cloudflare D1)

18 tables. The main ones:

```mermaid
erDiagram
  users ||--o{ sessions : "signs in with"
  users ||--o| userdata : "syncs"
  users ||--o{ checkins : "rates"
  users ||--o{ submissions : "adds"
  users ||--o{ push_subs : "gets alerts on"
  users {
    text id PK
    text email UK
    text name
    text pw_hash "PBKDF2, empty if Google-only"
    text salt
    text google_sub UK
  }
  sessions {
    text token PK "random 256-bit"
    text user_id FK
    int expires
  }
  userdata {
    text user_id PK
    text data "JSON of saved items"
    int updated
  }
  checkins {
    text user_id PK
    text noodle_key PK
    int rating
  }
  submissions {
    int id PK
    text user_id FK
    text barcode
    text brand
    text name
    int hidden "moderation"
  }
  push_subs {
    text endpoint PK
    text user_id FK
    text watch "JSON: saved noodles"
    text targets "JSON: price targets"
    text msg "next message to show"
  }
```

Others: `lists`, `bowls` (photo posts), `follows`, `reports`, `votes`, `faceoff`, `reactions`, `notifs`, `seen_prices`, `attempts` (rate limiting), `settings`, `errors`.

**Design choices**
- Synced user data is one JSON blob per user (`userdata`). Its shape changes often and it's only ever read whole, so a blob keeps the API simple. Data other people query (ratings, submissions, follows) gets its own table with indexes.
- The schema is created on the first request after a deploy by `functions/api/_middleware.ts` (`CREATE TABLE IF NOT EXISTS` plus additive `ALTER TABLE`s), so a deploy never needs a manual migration. `db/schema.sql` holds the original tables.

## Security

What's in the code today:

- **Passwords:** PBKDF2-SHA256, 100,000 rounds (the Workers limit), a random 16-byte salt per user, constant-time comparison (`functions/api/_lib.ts`).
- **Sessions:** random 256-bit token in an `HttpOnly; Secure; SameSite=Lax` cookie, 60-day expiry, deleted on sign-out.
- **Google sign-in:** the ID token's RS256 signature is checked against Google's public keys, plus issuer, audience and expiry (`functions/api/google.ts`). If a Google account matches an email that signed up with a password, the password is wiped and old sessions are revoked, because email sign-up doesn't prove you own the email.
- **CSRF:** routes that change account or community data reject requests whose `Origin` isn't the app's own. The scheduled push routes use the OIDC check below instead.
- **Rate limiting:** fixed-window limits stored in D1 on login (8 tries per 15 minutes per IP and email), sign-up, Google sign-in, push subscribe and other write routes.
- **SQL injection:** every query uses bound parameters (`prepare(...).bind(...)`).
- **Scheduled push routes locked to GitHub OIDC:** only this repo's own GitHub Actions on `main` can trigger alerts. The function checks GitHub's signed OIDC token (issuer, audience, repository, branch, expiry), so there's no shared secret to leak (`functions/api/push/_cron.ts`). The `push-lock-check.yml` workflow tests that a request without the token gets a 401.
- **No open proxy:** the image proxy only fetches HTTPS images from an allow-list of shop hosts (`functions/api/img.ts`).
- **Admin routes:** moderation checks the admin role on the server for every request.
- **Privacy:** signing out clears the account's data from the phone and unlinks its push subscription; deleting the account removes the user's rows from every user table. Research notes are stripped at build time so they never ship to phones.
- **Input limits:** request bodies capped at 300 KB, field lengths and ID formats validated.

## Tests

Unit tests (Vitest) cover the logic where a quiet mistake would mislead people or lose their data:

| File | What it checks |
|---|---|
| `tests/scoring.test.ts` | Cheapest price and multipacks, price per 100 g, health score penalties and limits, value scaling, missing scores counted as neutral, user weights |
| `tests/search.test.ts` | Typos, brand nicknames, Chinese, Korean and Vietnamese words, "Did you mean" suggestions |
| `tests/streak.test.ts` | Daily streak counting, missed days, month and year ends, and joining two phones' streaks (the bug that cut streaks to 1) |
| `tests/meSync.test.ts` | Sync merging: deleted items stay deleted on other phones (tombstones), re-adds win, pantry counts take the latest change |

GitHub Actions (`ci.yml`) runs the type-check, the tests and a production build on every push and pull request to `main`. Writing the tests turned up a real bug: Vietnamese flavour words with accents ("gà", "thịt bò") weren't being translated, because accents were stripped before the lookup. Fixed in `src/search.ts`.

## Challenges and how I solved them

- **Slow first load and slow taps.** Tapping one row re-rendered all 240 cards. Fix: memoised cards, noodle data split into its own cached chunk (main JS from 658 kB to 261 kB), and fonts that no longer block the first paint.
- **Streak lost when syncing two phones.** Merging two copies kept whichever was newer, so a phone that had been offline could cut a long streak back to 1. Fix: treat each copy as a run of days in a row; if the runs touch or overlap, join them into one streak (`mergeStreaks` in `src/streak.ts`). All "today" logic uses Sydney time so every phone agrees on the date.
- **Deleted items coming back.** Delete a noodle on your phone, and another device's older copy would add it back on the next sync. Fix: record a time for every add (+t) and remove (-t), and on merge keep whichever happened last. These are tombstones (`src/meSync.ts`).
- **iPhone page stuck while scrolling.** Side-scrolling card rows were also catching up/down swipes on iOS Safari, because an animation left cards slightly offset. Fix: rows only scroll sideways (`overflow-y: hidden`, `overscroll-behavior: contain`), and the animation skips cards inside them.
- **Messy real-world data.** Supermarket sites block scrapers, brands are spelled five ways, and some photos showed the wrong product. Fix: a brand alias table, URL-by-URL price rechecks that drop dead listings, a photo override file, and a confidence flag so the app is honest about weak data.

## What I'd improve next

- Tests for the API routes and the React screens (only the core logic is tested so far).
- A Content Security Policy header, and session tokens stored hashed in the database.
- A stronger password hash than PBKDF2 at 100k rounds once the platform allows it.
- Move search to the server if the catalogue grows past what's sensible to ship to a phone.
- Proper versioned database migrations instead of creating tables at request time.
- Official retailer data feeds instead of hand-researched prices.
- A native mobile app, once the web app has enough users to justify the cost of publishing.

## What I learned

I built Noodle Ranker with AI as a coding partner, using what I learned at uni to steer it, check its work and decide what to build. The project taught me:

- **Database design:** splitting data that changes often into a JSON blob per user, and giving data other people query its own indexed tables.
- **Frontend and backend together:** a React app talking to serverless API routes, and keeping the phone and the server in sync.
- **Security in practice:** password hashing, signed Google tokens, secure session cookies and rate limiting.
- **Monitoring:** logging errors to the database and watching what breaks on real phones.
- **Working with AI:** where it speeds things up, and where it gets things wrong and needs checking.
- **Growing a community:** ratings, barcode submissions and moderation, so users can add what's missing.

## Run it locally

```bash
npm install
npm run dev        # http://localhost:5173 (frontend only)
npm test           # unit tests
npm run build      # type-check + production build into dist/
npm run refresh    # rebuild noodle data from research/ and snapshot prices
```

The API needs Cloudflare (Pages Functions and a D1 binding named `DB`).

## Project structure

```
src/                  React app (components/, scoring, search, sync, streak)
src/data/             Built noodle, catalogue, shop and photo data
functions/api/        Backend API routes (Cloudflare Pages Functions)
functions/api/push/   Push alerts: subscribe, scheduled runs, delivery
public/sw.js          Service worker (offline + push)
scripts/              Data pipeline (merge research, build catalogue, snapshot prices)
tests/                Unit tests (Vitest)
research/             Hand-researched source data (extra/ and queue/ inside)
db/schema.sql         Original database tables
.github/workflows/    CI (type-check, tests, build) and scheduled jobs (prices, push alerts)
```

## License

All rights reserved, see [LICENSE](LICENSE).
