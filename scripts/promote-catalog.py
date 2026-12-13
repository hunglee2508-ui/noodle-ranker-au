"""Turn researched catalog noodles (research/queue/q-batch-*.json) into ranked noodle records in
research/r-promoted.json, which `npm run data` merges into noodles.json.

Each q-batch row names a catalog noodle (catalog_id) and adds what a score needs: a taste rating
and/or nutrition. Brand, name, origin, format, weight and every shop price come from the catalog.

Rules:
- A low-confidence rating usually belongs to a sibling product (other format or overseas version):
  keep the nutrition, drop the rating.
- Skip noodles already in the ranked list (same brand + format, similar name, or same review).
- One entry per noodle: other packs/shops of the same noodle only add their shop prices.
- Sodium outside 150-4000 mg and energy outside 300-4500 kJ per pack are treated as bad data.
- Rows left with neither a rating nor sodium are dropped.

Usage: python3 scripts/promote-catalog.py   (run `npm run data` without r-promoted.json first if
the ranked list already holds an older promotion)
"""
import json, glob, os, re
from difflib import SequenceMatcher

root = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
catalog = {p['id']: p for p in json.load(open(os.path.join(root, 'src/data/catalog.json')))}
promoted_path = os.path.join(root, 'research/r-promoted.json')
promoted_ids = {x['id'] for x in json.load(open(promoted_path))} if os.path.exists(promoted_path) else set()
# Compare against the hand-researched ranked list only, not an earlier run of this script.
ranked_list = [n for n in json.load(open(os.path.join(root, 'src/data/noodles.json'))) if n['id'] not in promoted_ids]
ranked_ids = {n['id'] for n in ranked_list}


def src_key(u):
    # Same review page written with/without https, www or a trailing slash.
    return re.sub(r'^https?://(www\.)?', '', u.strip().lower()).rstrip('/') if u else None


ranked_sources = {src_key(n.get('rating_source')) for n in ranked_list if n.get('rating_source')}
# Checked by hand: catalog listings that are a ranked noodle under another shop's name (pack size, spelling).
SAME_AS_RANKED = {
    'nongshim-ansung-tangmyun-noodle-soup-125g': 'nongshim-ansungtangmyun',
    'nongshim-champong-noodle-soup-130g': 'nongshim-champong',
    'nongshim-chapagetti-big-bowl-114g': 'nongshim-chapagetti',
    'nongshim-neoguri-mild-5-pack-120g': 'nongshim-neoguri-mild',
    'nongshim-potato-noodle-4-pack-100g': 'nongshim-potato-noodle',
    'nongshim-shin-kimchi-ramyun': 'nongshim-kimchi-ramyun',
    'nongshim-shin-light-non-fried-low-fat-ramen-97g': 'nongshim-shin-light',
    'nongshim-shin-ramyun-cup-small-68g': 'nongshim-shin-cup',
    'nongshim-shin-ramyun-mini-cup-2-pack-68g': 'nongshim-shin-cup',
    'nongshim-gourmet-spicy-shin-cup-noodle-soup-68g': 'nongshim-shin-cup',
    'nongshim-shin-ramyun-spicy-creamy-toomba-137g': 'nongshim-shin-toomba-stir-fry',
    'ottogi-jin-jjamppong-4-pack-130g': 'ottogi-jin-jjambbong',
    'paldo-namja-ramen-115g': 'paldo-namja-ramyun',
    'samyang-ramen-120g': 'samyang-ramen-original',
    'samyang-ramen-5-pack': 'samyang-ramen-original',
    'samyang-cheese-spicy-chicken-ramen-140g': 'samyang-buldak-cheese',
    'samyang-buldak-stew-ramen-5-pack-145g': 'samyang-buldak-stew',
    'samyang-buldak-habanero-lime-hot-chicken-ramen-5-pack-135g': 'samyang-buldak-habanero-lime',
    'samyang-buldak-carbonara-hot-chicken-cup-105g': 'samyang-buldak-carbonara',
    'nissin-ramen-kyushu-black-roasted-garlic': 'nissin-ramen-kyushu-black',
    'paldo-ilpum-jjajangmyeon-4-pack-200g': 'paldo-jjajangmen',
    'paldo-jjajang-men-black-bean-noodles-200g': 'paldo-jjajangmen',
    'nissin-cup-noodles-artificial-chicken-73g': 'nissin-cup-noodles-chicken',
    'nissin-demae-itcho-chu-qian-yi-ding-kyushu-pork-bone-thick-soup-100g': 'nissin-demae-kyushu-tonkotsu',
    'nissin-demae-itcho-chu-qian-yi-ding-sesame-oil-91g': 'nissin-demae-ramen-sesame-oil',
    'paldo-bibimmen-spicy-cold-130g': 'paldo-bibim-men',
    'paldo-bibimmen-spicy-cold-noodles': 'paldo-bibim-men',
    'paldo-spicy-cold-ramen-130g': 'paldo-bibim-men',
    'paldo-jjajangmen-black-bean': 'paldo-jjajangmen',
    'ottogi-jin-bibimmyeon-4-pack-156g': 'ottogi-jin-bibim-myeon',
    'nongshim-potato-noodle-soup': 'nongshim-potato-noodle',
    'nongshim-shin-kimchi-ramyun-5-pack-120g': 'nongshim-kimchi-ramyun',
    'nongshim-spicy-creamy-toomba': 'nongshim-shin-toomba-stir-fry',
    'nongshim-shin-ramyun-stir-fry-toomba-4-pack-137g': 'nongshim-shin-toomba-stir-fry',
    'nongshim-shin-toomba-stir-fry-137g': 'nongshim-shin-toomba-stir-fry',
    'paldo-namja-ramyun-5-pack-115g': 'paldo-namja-ramyun',
    'samyang-buldak-hot-chicken-habanero-lime-140g': 'samyang-buldak-habanero-lime',
    'samyang-buldak-hot-chicken-ramen-habanero-lime': 'samyang-buldak-habanero-lime',
    'samyang-buldak-spicy-ramen-habanero-lime-135g': 'samyang-buldak-habanero-lime',
}
# Checked by hand: unranked listings that are one noodle (merged into whichever was researched first).
SAME_NOODLE_GROUPS = [
    {'samyang-buldak-stew-ramen-bowl-120g', 'samyang-buldak-hot-chicken-stew-type-soup-big-bowl-120g'},
    {'mama-instant-bowl-rice-noodles-beef-65g', 'mama-noodles-bowl-pho-bo-beef-65g', 'mama-pho-bo-rice-noodle-cup-65g', 'mama-rice-noodles-beef-65g'},
    {'nongshim-neoguri-stir-fry-spicy-seafood', 'nongshim-stir-fried-neoguri-4-pack-137g'},
    {'nongshim-chapagetti-spicy-137g', 'nongshim-sichuan-chapagetti-5-pack-137g'},
    {'nissin-lightly-delicious-cup-noodle-57g', 'nissin-assari-oishii-cup-noodle-57g'},
    {'nissin-hakodate-salt-ramen', 'nissin-hakodate-shio-ramen'},
    {'paldo-instant-noodles-lobster-bowl-110g', 'paldo-lobster-king-cup-116g'},
    {'paldo-hwa-ramyun-original-5-pack-120g', 'paldo-hwa-ramyun-hot-spicy-120g'},
    {'nissin-lightly-delicious-cup-noodle-seafood-60g', 'nissin-easy-seafood-cup-noodles-60g', 'nissin-assari-oishii-cup-noodle-seafood-60g'},
]

# Nutrition found for these doesn't fit the listing: the barcode led to another
# product (Seolleongtang cup -> Gomtang), or the label covers a bag of 4 minis.
BAD_NUTRITION = {'paldo-seolleongtang-cup-large-105g', 'nissin-mug-noodles-94g'}
SAME_NOODLE = {cid: frozenset(g) for g in SAME_NOODLE_GROUPS for cid in g}
NUT = ['energy_kj', 'protein_g', 'fat_g', 'sat_fat_g', 'carbs_g', 'sugars_g', 'sodium_mg']
BOUNDS = {'sodium_mg': (150, 4000), 'energy_kj': (300, 4500)}
STOP = {'noodle', 'noodles', 'instant', 'ramen', 'ramyun', 'ramyeon', 'flavour', 'flavor', 'pack', 'packs', 'cup',
        'bowl', 'big', 'the', 'and', 'with', 'soup', 'korean', 'x', 'g', 'multipack', 'multi', 'bag', 'bags', 'of',
        'gourmet', 'premium', 'original', 'value', 'family', 'style'}


def slug(s):
    s = re.sub(r'[^\w\s-]', '', s.lower(), flags=re.ASCII)
    return re.sub(r'[\s_-]+', '-', s).strip('-')


def num(x):
    return x if isinstance(x, (int, float)) and not isinstance(x, bool) else None


def words(s):
    return {w for w in slug(s).split('-') if len(w) > 1 and not w[0].isdigit() and w not in STOP}


def same_word(a, b):
    return a == b or (len(a) > 3 and len(b) > 3 and SequenceMatcher(None, a, b).ratio() >= 0.8)


def similar(a, b):
    # Share of words that match (allowing spelling variants like Ilpum/Ilpoom), over the longer name.
    if not a and not b:
        return True
    if not a or not b:
        return False
    hit = sum(1 for w in a if any(same_word(w, v) for v in b))
    return hit / max(len(a), len(b)) >= 0.66


ranked_words = [(n['brand'].lower(), n.get('format'), words(n['name'])) for n in ranked_list]


def already_ranked(p):
    w = words(p['name'])
    return any(b == p['brand'].lower() and f == p.get('format') and similar(w, rw) for b, f, rw in ranked_words)


rows = []
for f in sorted(glob.glob(os.path.join(root, 'research/queue/q-batch-*.json')), key=lambda f: int(re.search(r'(\d+)\.json$', f).group(1))):
    try:
        rows += json.load(open(f))
    except Exception as e:
        print('skip', f, e)

out, used = [], set()
stats = {'no_catalog': 0, 'already_ranked': 0, 'merged_twin': 0, 'no_data': 0, 'low_conf_rating': 0, 'out_of_bounds': 0}
for r in rows:
    p = catalog.get(r.get('catalog_id'))
    # A listing linked to a noodle this script promoted earlier is still fair game.
    if not p or (p.get('ranked_id') and p['ranked_id'] not in promoted_ids):
        stats['no_catalog' if not p else 'already_ranked'] += 1; continue
    nut = {k: num((r.get('nutrition_per_pack') or {}).get(k)) for k in NUT}
    if r['catalog_id'] in BAD_NUTRITION:
        nut = {k: None for k in NUT}
    for k, (lo, hi) in BOUNDS.items():
        if nut[k] is not None and not (lo <= nut[k] <= hi):
            nut[k] = None; stats['out_of_bounds'] += 1
    rating = num(r.get('taste_rating'))
    if r.get('confidence') == 'low' and rating is not None:
        rating = None; stats['low_conf_rating'] += 1
    src = r.get('rating_source') if rating is not None else None
    if r['catalog_id'] in SAME_AS_RANKED and SAME_AS_RANKED[r['catalog_id']] not in ranked_ids:
        raise SystemExit(f"SAME_AS_RANKED points at missing ranked id {SAME_AS_RANKED[r['catalog_id']]}")
    if r['catalog_id'] in SAME_AS_RANKED or (src and src_key(src) in ranked_sources) or already_ranked(p):
        stats['already_ranked'] += 1; continue
    # One ranked entry per noodle: other packs of it (same brand, format and core name) only add shop prices.
    core = (p['brand'].lower(), p.get('format'), words(p['name']))
    canon = SAME_NOODLE.get(r['catalog_id'])
    twin = next((x for x in out if x['_cid'] in canon), None) if canon else None
    twin = twin or next((x for x in out if (x['brand'].lower() == core[0] and x['format'] == core[1] and similar(core[2], words(x['name'])))
                 or (src and x['rating_source'] == src and x['format'] == p.get('format'))), None)
    if twin:
        for o in p.get('offers', []):
            if num(o.get('price_aud')) and o['price_aud'] > 0 and not any(s['store'] == o['store'] and s['count'] == (o.get('count') or 1) for s in twin['store_prices']):
                twin['store_prices'].append({'store': o['store'], 'price_aud': o['price_aud'], 'count': o.get('count') or 1,
                                             'url': o.get('url'), 'checked': o.get('checked'), 'on_special': bool(o.get('on_special'))})
                if o['store'] not in twin['stores']:
                    twin['stores'].append(o['store'])
        if twin['taste_rating'] is None and rating is not None:
            twin['taste_rating'], twin['rating_source'] = min(5, max(0, rating)), src
        for k in NUT:
            if twin['nutrition_per_pack'][k] is None and nut[k] is not None:
                twin['nutrition_per_pack'][k] = nut[k]
        twin['_merged'] += 1
        stats['merged_twin'] += 1; continue
    if rating is None and nut['sodium_mg'] is None:
        stats['no_data'] += 1; continue
    rid = slug(f"{p['brand']} {p['name']}") or p['id']
    if rid in ranked_ids or rid in used:
        rid = p['id']
    if rid in ranked_ids or rid in used:
        stats['already_ranked'] += 1; continue
    used.add(rid)
    prices = [{'store': o['store'], 'price_aud': o['price_aud'], 'count': o.get('count') or 1, 'url': o.get('url'),
               'checked': o.get('checked'), 'on_special': bool(o.get('on_special'))}
              for o in p.get('offers', []) if num(o.get('price_aud')) and o['price_aud'] > 0]
    out.append({
        'id': rid, 'brand': p['brand'], 'name': p['name'], 'origin': p.get('origin') or 'Unknown',
        'format': p.get('format') if p.get('format') in ('packet', 'cup', 'bowl') else 'packet',
        'net_weight_g': num(p.get('net_weight_g')), 'price_aud': None, 'multipack': None,
        'stores': sorted({o['store'] for o in prices}), 'store_prices': prices,
        'price_source': prices[0]['url'] if prices else None,
        'nutrition_per_pack': nut, 'nutrition_source': r.get('nutrition_source'),
        'taste_rating': min(5, max(0, rating)) if rating is not None else None, 'rating_source': src,
        'spice': num(r.get('spice')) or 0, 'vegetarian': r.get('vegetarian') if isinstance(r.get('vegetarian'), bool) else None,
        'style': r.get('style') if r.get('style') in ('soup', 'dry', 'soupless') else None,
        'flavour': p.get('flavour'), 'notes': r.get('notes') or '',
        'confidence': r.get('confidence') if r.get('confidence') in ('high', 'medium', 'low') else 'low',
        '_merged': 0, '_cid': p['id'],
    })

# A noodle whose only data was a twin's borrowed (dropped) rating may still lack both: drop it.
out = [x for x in out if x['taste_rating'] is not None or x['nutrition_per_pack']['sodium_mg'] is not None]
for x in out:
    del x['_merged'], x['_cid']
json.dump(out, open(promoted_path, 'w'), ensure_ascii=False, indent=1)
print(f'rows {len(rows)} -> promoted {len(out)} (with rating {sum(1 for x in out if x["taste_rating"] is not None)}, '
      f'with sodium {sum(1 for x in out if x["nutrition_per_pack"]["sodium_mg"] is not None)})')
print('stats', stats)
