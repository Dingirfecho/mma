"""Arma apps/web/data/gimnasios.json y plano.json.
Uso: pip install pyarrow shapely && python3 scripts/build_data.py /tmp/overture
Baja de Overture Maps los lugares, partidos y avenidas la primera vez."""
import collections, json, math, os, re, sys, unicodedata
import pyarrow.compute as pc, pyarrow.dataset as ds, pyarrow.fs as pafs, pyarrow.parquet as pq
from shapely import wkb
from shapely.geometry import Point
from shapely.ops import linemerge, unary_union

VERSION = '2026-12-16.0'
BOX = (-59.05, -35.1, -57.85, -34.25)
HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '..', 'apps', 'web', 'data')
CACHE = sys.argv[1] if len(sys.argv) > 1 else '/tmp/overture'
# CABA, los 24 partidos del GBA y los del aglomerado que lo rodean.
PARTIDOS = ('Almirante Brown,Avellaneda,Berazategui,Esteban Echeverría,Ezeiza,Florencio Varela,General San Martín,Hurlingham,'
  'Ituzaingó,José C. Paz,La Matanza,Lanús,Lomas de Zamora,Malvinas Argentinas,Merlo,Moreno,Morón,Quilmes,San Fernando,San Isidro,'
  'San Miguel,Tigre,Tres de Febrero,Vicente López,Escobar,Pilar,General Rodríguez,Marcos Paz,Cañuelas,San Vicente,Presidente Perón').split(',')
MIN_CONF = .5

def norm(s):
    return unicodedata.normalize('NFD', s or '').encode('ascii', 'ignore').decode().lower()

def fetch(name, path, extra=None, cols=None):
    f = os.path.join(CACHE, name + '.parquet')
    if not os.path.exists(f):
        os.makedirs(CACHE, exist_ok=True)
        s3 = pafs.S3FileSystem(anonymous=True, region='us-west-2', proxy_options=os.environ.get('HTTPS_PROXY'))
        b = lambda k: pc.field('bbox', k)
        flt = (b('xmax') > BOX[0]) & (b('xmin') < BOX[2]) & (b('ymax') > BOX[1]) & (b('ymin') < BOX[3])
        if extra is not None: flt = flt & extra
        d = ds.dataset(f'overturemaps-us-west-2/release/{VERSION}/{path}/', filesystem=s3, format='parquet')
        pq.write_table(d.to_table(filter=flt, columns=cols), f)
    return pq.read_table(f).to_pylist()

places = fetch('places', 'theme=places/type=place', cols=['id', 'names', 'addresses', 'taxonomy', 'confidence', 'socials', 'phones', 'websites', 'bbox'])
areas = fetch('areas', 'theme=divisions/type=division_area', pc.field('country') == 'AR', ['names', 'subtype', 'class', 'geometry'])
roads = fetch('roads2', 'theme=transportation/type=segment', pc.field('class').isin(['motorway', 'trunk', 'primary', 'secondary']), ['names', 'class', 'geometry'])

zones, caba = {}, None
for a in areas:
    if a['subtype'] == 'county' and a['class'] == 'land':
        k = re.sub('^Partido del? ', '', a['names']['primary'])
        if k in PARTIDOS: zones[k] = wkb.loads(a['geometry'])
        elif 'Ciudad' in k: caba = wkb.loads(a['geometry'])
assert len(zones) == len(PARTIDOS)
zones['CABA'] = caba
hoods = [(a['names']['primary'], wkb.loads(a['geometry'])) for a in areas if a['subtype'] == 'macrohood']
hoods = [h for h in hoods if caba.contains(h[1].representative_point())]

def where(x, y):
    p = Point(x, y)
    z = next((k for k, g in zones.items() if g.contains(p)), None)
    if z != 'CABA': return z, None
    h = min(hoods, key=lambda h: h[1].distance(p))
    return z, h[0]

DISC = [
  ('mma', r'\bmma\b|artes marciales mixtas|mixed martial|vale todo'),
  ('bjj', r'jiu.?jitsu(?! japones)|\bbjj\b|\bgracie\b|sukata|lotus (club|avellaneda)|pantera negra|cicero costha|six blades|faixa preta|marcelo garcia|grappling|\bluta\b'),
  ('box', r'\bboxeo|\bboxing|\bboxeador|academia de box\b|argentina de box\b'),
  ('kick', r'kick|k1\b|full contact'),
  ('muay', r'muay|\bthai ?box|boxeo thai|cañuelas thai'),
  ('tkd', r'taekwon|tae ?kwon|\btkd|dojang|chaiu'),
  ('kar', r'karate|shotokan|kyokushin|shorin|okinawa|\bjka\b|\bjks\b|goju|shito'),
  ('jud', r'\bjudo\b'),
  ('kf', r'kung|wu ?shu|wing ?(chun|tsun|tjun)|wyng|shaolin|choy lee|hung sing|kongtong|pa ?-?kua|sanda\b|qiang|long chuan|moy fah'),
  ('aik', r'aiki|\bcda\b'),
  ('cap', r'capoeira'),
  ('def', r'krav|defensa personal|kapap|systema'),
  ('tai', r'tai ?-?chi|taiji|chi kung|qi ?gong'),
  ('otra', r'bujinkan|ninjutsu|ninja|kendo|iaido|iaijutsu|hapkido|sipalki|kenpo|kempo|tang soo|tang su|soo bahk|gumdo|kumdo|gum kwan|choi kwang|kali\b|panantukan|sambo\b|jiu.?jitsu japones|kitakai|nishi dojo|fma\b|amk\b|songahm'),
]
def disciplines(name):
    s = norm(name)
    d = [k for k, r in DISC if re.search(norm(r) if 'ñ' in r else r, s)]
    if 'japones' in s and 'bjj' in d: d.remove('bjj')
    return d

SPORT = {'martial_arts_club', 'boxing_class', 'boxing_gym', 'kickboxing_club', 'gym', 'sports_and_recreation', 'sport_league', 'school', 'education',
  'sport_or_fitness_facility', 'amateur_sport_team', 'stadium_arena', 'fitness_trainer', '', 'tai_chi_studio', 'social_or_community_service',
  'gymnastics_center', 'boot_camp', 'tutoring_service', 'professional_service', 'elementary_school', 'non_governmental_association',
  'arts_and_entertainment', 'boxing_club'}
SHOP = re.compile(r'indumentaria|\bshop\b|store|masaje|embassy|polo club|tienda|supply|catering|burger|taco|sushi|funbox|aero box|danza|bebe|esclerosis|cancer')
FIGHT = re.compile(r'fight|combat|dojo|artes marciales|marcial|martial|fighter|peleador|lucha\b')

cur = json.load(open(os.path.join(HERE, 'curado.json')))
extra = {norm(k): v.split() for k, v in cur['disciplinas_por_nombre'].items()}
bad = {norm(x) for x in cur['excluir_nombre']}

def addr(p):
    a = (p['addresses'] or [{}])[0]
    return re.sub(r'\s+', ' ', a.get('freeform') or '').strip(), a.get('locality')

STOP = {'av', 'avenida', 'calle', 'dr', 'gral', 'general', 'de', 'la', 'el', 'del', 'los', 'las', 'pres', 'presidente', 'cnel', 'coronel', 'almirante', 'gobernador', 'doctor', 'diagonal', 'caba', 'ciudad', 'buenos', 'aires', 'piso', 'gdor', 'c'}
def split(a):
    """Palabras de la calle y altura."""
    s = norm(a); nums = [int(x) for x in re.findall(r'(?<![a-z\d])\d{2,5}(?![a-z\d])', s)]
    if re.match(r'(av\.? )?(14|9) de julio', s): nums = nums[-1:] if len(nums) and nums[-1] != 14 else []
    return {w for w in re.findall(r'[a-z]+|\d+(?= de )', s) if w not in STOP and len(w) > 1}, nums

index = collections.defaultdict(list)
for p in places:
    a, _ = addr(p)
    if not a: continue
    w, nums = split(a)
    if not nums: continue
    for t in w: index[t].append((w, nums, p['bbox']['xmin'], p['bbox']['ymin']))

def locate(a, zone, limit=120):
    """Ubica una dirección por los comercios de la misma calle con la altura más parecida."""
    w, nums = split(a); num = nums[-1]; key = max(w, key=len); c = []
    for ww, nn, x, y in index[key]:
        if len(w & ww) < len(w) and not (ww <= w and key in ww): continue
        d = min(abs(k - num) for k in nn)
        if d <= limit: c.append((d, x, y))
    c = [q for q in sorted(c) if zones[zone].buffer(.002).contains(Point(q[1], q[2]))][:7]
    if not c: return None
    near = [q for q in c if q[0] <= c[0][0] + 15]
    mx = sorted(q[1] for q in near)[len(near) // 2]; my = sorted(q[2] for q in near)[len(near) // 2]
    q = min(near, key=lambda q: math.hypot(q[1] - mx, q[2] - my))
    return q[1], q[2], q[0]

def dist(a, b):
    return math.hypot((a[0] - b[0]) * 91500, (a[1] - b[1]) * 111000)

ORDER = [k for k, _ in DISC]
rows = []
for g in cur['gimnasios']:
    pos = locate(g['a'], g['z']) or locate(g['a'], g['z'], 900)
    if not pos: print('SIN UBICAR', g['n'], g['a'], g['z']); continue
    if pos[2] > 40: print('aprox', g['n'], g['a'], pos[2])
    z, h = where(pos[0], pos[1])
    src = g['s'].split(); own = src[0] in ('breakers', 'goa', 'ufc', 'pfc', 'sukata', 'kmt', 'ccfa', 'fusion')
    rows.append(dict(n=g['n'], a=g['a'], z=g['z'], h=h or g.get('l'), d=sorted(g['d'].split(), key=ORDER.index), x=pos[0], y=pos[1],
      t=g.get('t'), ig=g.get('ig'), w=g.get('w'), s=src, v=2 if own else 1, num=split(g['a'])[1][-1], street=split(g['a'])[0]))
cured = len(rows)

def fb(p):
    return next((u for u in p['socials'] or [] if 'facebook.com' in u), None)
def insta(p):
    for u in p['websites'] or []:
        m = re.search(r'instagram\.com/([\w.]{3,30})(?:[/?]|$)', u, re.I)
        if m and m[1].lower() not in ('p', 'reel', 'explore'): return m[1]

seen = 0
for p in sorted(places, key=lambda p: -p['confidence']):
    name = re.sub(r'\s+', ' ', unicodedata.normalize('NFKC', p['names']['primary'] if p['names'] else '')).strip()
    s = norm(name); cat = (p['taxonomy'] or {}).get('primary') or ''
    if p['confidence'] < MIN_CONF or s in bad or SHOP.search(s) or cat not in SPORT: continue
    d = extra.get(s) or disciplines(name)
    if cat in ('boxing_class', 'boxing_gym', 'boxing_club') and not d: d = ['box']
    if cat == 'tai_chi_studio' and not d: d = ['tai']
    if not d and not (cat == 'martial_arts_club' or (cat in ('gym', 'sports_and_recreation', '') and FIGHT.search(s))): continue
    a, loc = addr(p)
    if not a or not re.search(r'\d', a): continue
    a = re.sub(r'(^|, )[A-Z]?\d{4}[A-Z]{3}(?=,|$)|^[A-Z]{3}(?=,)', '', a).strip(' ,')
    x, y = p['bbox']['xmin'], p['bbox']['ymin']
    z, h = where(x, y)
    if not z: continue
    st, nums = split(a); key = re.sub('[^a-z0-9]', '', s); dup = None
    for r in rows:
        m = dist((x, y), (r['x'], r['y']))
        rk = re.sub('[^a-z0-9]', '', norm(r['n']))
        same = r['num'] in nums and r['street'] & st
        if rk == key and r['z'] == z and (r['num'] in nums or m < 600): dup = r; break
        if m < 600 and (rk == key or (min(len(rk), len(key)) > 7 and (rk in key or key in rk))): dup = r; break
        if m < 400 and same and r['v'] and (set(d) & set(r['d']) or not d): dup = r; break
        if m < 150 and same and set(d) == set(r['d']): dup = r; break
    if dup:
        dup.setdefault('fb', fb(p)); dup['fb'] = dup['fb'] or fb(p)
        dup['t'] = dup['t'] or (p['phones'] or [None])[0]; dup['ig'] = dup['ig'] or insta(p)
        if dup['v'] and 'ov' not in dup['s']: dup['s'].append('ov'); dup['x'], dup['y'] = (x, y) if same else (dup['x'], dup['y'])
        continue
    rows.append(dict(n=name, a=a, z=z, h=h or loc, d=d, x=x, y=y, t=(p['phones'] or [None])[0], ig=insta(p), w=None, fb=fb(p), s=['ov'], v=0,
      num=nums[-1] if nums else -1, street=st)); seen += 1

for r in rows:
    if r['v'] == 1 and len(r['s']) > 1: r['v'] = 2     # dos fuentes distintas
def tel(t):
    if not t: return None
    c = re.sub(r'[^\d+]', '', t)
    if not c.startswith('+54') or len(c) < 12: return None
    return t if ' ' in t else c

rows.sort(key=lambda r: ('mma' not in r['d'], -r['v'], norm(r['n'])))
cueva = json.load(open(os.path.join(HERE, 'lacueva.json')))
ids = collections.Counter(); final = []
for r in rows:
    base = re.sub('[^a-z0-9]+', '-', norm(r['n'])).strip('-')[:40] or 'gimnasio'
    ids[base] += 1
    o = dict(id=base + (f'-{ids[base]}' if ids[base] > 1 else ''), n=r['n'], a=r['a'], z=r['z'], h=r['h'], d=r['d'], p=[round(r['x'], 5), round(r['y'], 5)],
      t=tel(r['t']), ig=r['ig'], w=r['w'], fb=r.get('fb'), s=r['s'], v=r['v'])
    final.append({k: v for k, v in o.items() if v not in (None, [], '')})
data = dict(fecha='2026-12', fuentes={**cur['fuentes'], 'ov': 'https://overturemaps.org/'}, gimnasios=[cueva] + final)
os.makedirs(OUT, exist_ok=True)
with open(os.path.join(OUT, 'gimnasios.json'), 'w') as f:
    f.write('{"fecha":%s,"fuentes":%s,"gimnasios":[\n' % (json.dumps(data['fecha']), json.dumps(data['fuentes'])))
    f.write(',\n'.join(json.dumps(g, ensure_ascii=False, separators=(',', ':')) for g in data['gimnasios'])); f.write('\n]}\n')

# Plano: partidos, barrios y avenidas en coordenadas enteras (1e-4 grados).
def ring(g, tol):
    g = g.simplify(tol); ps = g.geoms if g.geom_type == 'MultiPolygon' else [g]
    return [[[round((x - BOX[0]) * 1e4), round((BOX[3] - y) * 1e4)] for x, y in p.exterior.coords] for p in ps if p.area > 1e-6]
region = unary_union([g.buffer(0) for g in zones.values()])
groups = collections.defaultdict(list)
for r in roads:
    g = wkb.loads(r['geometry'])
    if g.intersects(region): groups[((r['names'] or {}).get('primary') or '', {'primary': 0, 'secondary': 2}.get(r['class'], 1))].append(g)
lines = []
for (name, big), gs in sorted(groups.items()):
    m = linemerge(gs) if len(gs) > 1 else gs[0]
    for g in (m.geoms if hasattr(m, 'geoms') else [m]):
        c = [[round((x - BOX[0]) * 1e4), round((BOX[3] - y) * 1e4)] for x, y in g.simplify(.0002).coords]
        lines.append([int(big), name, c])
plano = dict(origen=[BOX[0], BOX[3]], escala=1e4,
  zonas=[dict(n=k, c=[round(g.representative_point().x, 4), round(g.representative_point().y, 4)], r=ring(g, .0006)) for k, g in zones.items()],
  barrios=[dict(n=k, c=[round(g.representative_point().x, 4), round(g.representative_point().y, 4)], r=ring(g, .0002)) for k, g in hoods], calles=lines)
json.dump(plano, open(os.path.join(OUT, 'plano.json'), 'w'), ensure_ascii=False, separators=(',', ':'))
print(len(final) + 1, 'gimnasios,', cured, 'curados;', collections.Counter(r['v'] for r in rows), collections.Counter(d for r in rows for d in r['d']), 'sin disciplina', sum(not r['d'] for r in rows))
print(collections.Counter(r['z'] for r in rows))
