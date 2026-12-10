"""Merge research/shops-*.json (grocers found per city) into src/data/shops.json.

Shops without coordinates get the centre of their suburb from an Australian postcode list
(suburb-level, the same precision the app already uses). Duplicates (same name and suburb) are
skipped. Usage:
  python3 scripts/merge-shops.py /path/to/aus_postcodes.json
The postcode list comes from the npm package aus-postcode-suburbs (lib/resources/aus_postcodes.json).
"""
import json, re, sys, glob, os

root = os.path.join(os.path.dirname(__file__), '..')
shops_path = os.path.join(root, 'src/data/shops.json')
shops = json.load(open(shops_path))
pc = json.load(open(sys.argv[1]))

KINDS = {'Pan-Asian', 'Chinese', 'Korean', 'Japanese', 'Vietnamese', 'Thai', 'Indian', 'Filipino', 'Online'}
centre = {}
for r in pc:
    if r.get('lat') and r.get('long'):
        centre.setdefault((r['locality'].upper(), r['state']), (r['lat'], r['long']))

def suburb_of(area):
    a = re.sub(r'\(.*?\)', '', area).split(',')[0].strip()
    a = re.sub(r'^(Shop|Level|Unit)\b.*?\s(?=[A-Z][a-z])', '', a)
    return a

def key(s):
    return (re.sub(r'\W', '', s['name'].lower()), re.sub(r'\W', '', suburb_of(s['area']).lower()))

# Leave out shops we could not confirm are still trading: very old directory listings,
# shops seen for sale or closed, and wholesalers.
DOUBT = re.compile(r'dated|for sale|closed|wholesale|business', re.I)
SKIP_NAMES = ('Q Kommus', 'Sabine Supermarket', 'Sandy Mart', 'Woori Mart', 'Saigon Supermarket', 'Hong Hung', 'Nam Variety')
def doubtful(s):
    return 'maangchi' in (s.get('url') or '').lower() or DOUBT.search(s.get('note') or '') or any(n.lower() in s['name'].lower() for n in SKIP_NAMES)

seen = {key(s) for s in shops}
added = filled = skipped = 0
for f in sorted(glob.glob(os.path.join(root, 'research/shops-*.json'))):
    for s in json.load(open(f)):
        if not s.get('name') or not s.get('area') or not s.get('city'):
            skipped += 1; continue
        if doubtful(s):
            skipped += 1; continue
        if s.get('kind') not in KINDS: s['kind'] = 'Pan-Asian'
        if key(s) in seen:
            continue
        if s['kind'] != 'Online' and (s.get('lat') is None or s.get('lng') is None):
            c = centre.get((suburb_of(s['area']).upper(), s.get('state', '')))
            if not c:
                c = centre.get((s['city'].upper(), s.get('state', '')))
            if c:
                s['lat'], s['lng'] = round(c[0], 4), round(c[1], 4); filled += 1
        out = {k: s[k] for k in ('name', 'area', 'kind', 'note', 'lat', 'lng', 'city', 'state', 'url') if s.get(k) is not None}
        out.setdefault('note', '')
        shops.append(out); seen.add(key(s)); added += 1

json.dump(shops, open(shops_path, 'w'), ensure_ascii=False, indent=1)
print(f'added {added}, coordinates from suburb centre {filled}, skipped {skipped}, total {len(shops)}')
