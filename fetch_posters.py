import json, os, urllib.request, concurrent.futures, hashlib, collections

BASE = os.path.dirname(os.path.abspath(__file__))

films = json.load(open(os.path.join(BASE, 'films.json')))
out = os.path.join(BASE, 'posters')
os.makedirs(out, exist_ok=True)

def get(f):
    path = os.path.join(out, f['id'] + '.jpg')
    if os.path.exists(path) and os.path.getsize(path) > 500:
        return f['id'], True
    try:
        req = urllib.request.Request(f['img'], headers={'User-Agent': 'Mozilla/5.0 (film-archive build)'})
        with urllib.request.urlopen(req, timeout=40) as r:
            data = r.read()
        if len(data) < 800:
            return f['id'], False
        with open(path, 'wb') as fh:
            fh.write(data)
        return f['id'], True
    except Exception:
        return f['id'], False

ok = 0; fail = []
with concurrent.futures.ThreadPoolExecutor(24) as ex:
    for ident, good in ex.map(get, films):
        if good: ok += 1
        else: fail.append(ident)

print('downloaded', ok, 'failed', len(fail))

# detect repeated placeholder images
hashes = collections.defaultdict(list)
for f in films:
    p = os.path.join(out, f['id'] + '.jpg')
    if os.path.exists(p):
        hashes[hashlib.md5(open(p, 'rb').read()).hexdigest()].append(f['id'])

repeats = {h: ids for h, ids in hashes.items() if len(ids) > 3}
print('repeated image groups:', len(repeats), 'items:', sum(len(v) for v in repeats.values()))
placeholder_ids = set()
for h, ids in repeats.items():
    print(' group', h[:8], len(ids), 'eg', ids[:3])
    placeholder_ids.update(ids)

# mark availability in films.json
for f in films:
    p = os.path.join(out, f['id'] + '.jpg')
    f['img_ok'] = os.path.exists(p) and f['id'] not in placeholder_ids
    f['src'] = 'posters/' + f['id'] + '.jpg' if f['img_ok'] else ''

json.dump(films, open(os.path.join(BASE, 'films.json'), 'w'), ensure_ascii=False, separators=(',', ':'))

# regenerate the data file used by the site
site = [{'t': f['t'], 'd': f['d'], 'y': f['y'], 's': f['s'], 'subs': f['subs'],
         'l': f['l'], 'src': f['src'] or ''} for f in films]
open(os.path.join(BASE, 'films.js'), 'w').write(
    'window.FILMS=' + json.dumps(site, ensure_ascii=False, separators=(',', ':')) + ';\n')
print('missing/placeholder:', sum(1 for f in films if not f['img_ok']))
print('total size MB:', round(sum(os.path.getsize(os.path.join(out, n)) for n in os.listdir(out)) / 1e6, 1))
