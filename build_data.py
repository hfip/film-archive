import csv, json, os, re, sys

BASE = os.path.dirname(os.path.abspath(__file__))

rows = []
with open(os.path.join(BASE, 'films.csv'), encoding='utf-8', newline='') as f:
    reader = csv.reader(f)
    data = list(reader)

# find header row (Film Name,...)
header_i = next(i for i, r in enumerate(data) if r and r[0].strip().lower().startswith('film name'))
header = [c.strip() for c in data[header_i]]
print('header:', header, 'rows:', len(data) - header_i - 1)

def clean_title(name):
    t = name.strip()
    # space separated release names: Title 2002 480p DVD
    t = re.sub(r'^(.*?)[\s(]+(?:19|20)\d{2}[)\s]+(?=(?:\d{3,4}[pi]|dvd|blu-?ray|web|hdtv|remux|x26[45]|aac|hevc|uhd|4k)\b).*$', r'\1', t, flags=re.I)
    # dotted scene names: Title.Year.1080p.BluRay...
    m = re.match(r'^(.*?)\.((?:19|20)\d{2})\.', t)
    if m:
        t = m.group(1).replace('.', ' ')
    else:
        t = re.sub(r'\s+(BluRay|BLURAY)\s+REMUX\s*$', '', t, flags=re.I)
        t = re.sub(r'\s+\d{3,4}[pi]\s*$', '', t, flags=re.I)
        t = re.sub(r'\s+(REMUX|WEB-?DL|WEBRip|DVDRip|HDTV|BDRip|BluRay|x264|x265|HEVC|AAC|10bit)\b.*$', '', t, flags=re.I)
    t = re.sub(r'\s+', ' ', t).strip(' ,-.')
    return t

films = []
seen = set()
for r in data[header_i+1:]:
    if not r or len(r) < 6:
        continue
    name, director, year, size, subs, link = [c.strip() for c in r[:6]]
    if not name or not link.startswith('http'):
        continue
    m = re.search(r'archive\.org/details/([^/?#]+)', link)
    if not m:
        continue
    ident = m.group(1)
    if ident in seen:
        continue
    seen.add(ident)
    # prefer the year embedded in the release name (usually the film's year)
    y = year
    ym = re.search(r'\.((?:19|20)\d{2})\.', name)
    if not ym:
        paren = re.findall(r'\(((?:19|20)\d{2})\)', name)
        ym = paren[-1] if paren else None
    else:
        ym = ym.group(1)
    if ym:
        y = ym
    title = clean_title(name)
    # remove trailing (year) from display title
    title = re.sub(r'\s*\(\d{4}\)\s*$', '', title).strip()
    directors = [d.strip() for d in director.split(',') if d.strip()]
    films.append({
        't': title,
        'd': director,
        'y': int(y) if y.isdigit() else None,
        's': float(size) if size.replace('.', '', 1).isdigit() else None,
        'subs': subs.lower().startswith('y'),
        'l': 'https://archive.org/details/' + ident,
        'id': ident,
        'img': 'https://archive.org/services/img/' + ident,
    })

print('films:', len(films))
print('no year:', sum(1 for f in films if not f['y']))
print('no director:', sum(1 for f in films if not f['d']))
print('subs:', sum(1 for f in films if f['subs']))
print('size missing:', sum(1 for f in films if not f['s']))

with open(os.path.join(BASE, 'films.json'), 'w', encoding='utf-8') as f:
    json.dump(films, f, ensure_ascii=False, separators=(',', ':'))

# rough repo size estimate
print('json bytes:', len(json.dumps(films, ensure_ascii=False, separators=(',', ':')).encode()))
for x in films[:3]:
    print(x)
