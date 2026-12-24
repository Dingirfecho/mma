"""Arma apps/web/data/mundo.json, el mapa visto de lejos: avenidas, zonas, río y parques. De cerca está build_city.py.
Uso: python3 scripts/build_world.py /tmp/overture   (después de build_data.py, que baja lugares, zonas y avenidas)
Las posiciones van en décimos de unidad; una unidad son 45 metros. x crece al este y z al sur."""
import collections, json, math, os, re, sys
import pyarrow.compute as pc, pyarrow.dataset as ds, pyarrow.fs as pafs, pyarrow.parquet as pq
from shapely import wkb, STRtree
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import transform, unary_union

VERSION, BOX = '2026-12-16.0', (-59.05, -35.1, -57.85, -34.25)
UNIT, LON0, LAT0, KY = 45, -58.4703, -34.61854, 111320  # el centro es La Cueva
KX = KY * math.cos(math.radians(LAT0))
HERE = os.path.dirname(os.path.abspath(__file__)); DATA = os.path.join(HERE, '..', 'apps', 'web', 'data')
CACHE = sys.argv[1] if len(sys.argv) > 1 else '/tmp/overture'
exec(re.search(r"PARTIDOS = .*?split\(','\)", open(os.path.join(HERE, 'build_data.py')).read(), re.S)[0])

def fetch(name, path=None, cols=None):
    f = os.path.join(CACHE, name + '.parquet')
    if not os.path.exists(f):
        s3 = pafs.S3FileSystem(anonymous=True, region='us-west-2', proxy_options=os.environ.get('HTTPS_PROXY')); b = lambda k: pc.field('bbox', k)
        d = ds.dataset(f'overturemaps-us-west-2/release/{VERSION}/{path}/', filesystem=s3, format='parquet')
        pq.write_table(d.to_table(filter=(b('xmax') > BOX[0]) & (b('xmin') < BOX[2]) & (b('ymax') > BOX[1]) & (b('ymin') < BOX[3]) & (b('xmax') - b('xmin') > .003), columns=cols), f)
    return pq.read_table(f).to_pylist()

at = lambda lon, lat: ((lon - LON0) * KX / UNIT, (LAT0 - lat) * KY / UNIT)
def shape(r):
    import numpy as np
    return transform(lambda x, y: ((np.asarray(x) - LON0) * KX / UNIT, (LAT0 - np.asarray(y)) * KY / UNIT), wkb.loads(r['geometry']))
polys = lambda g: [p for p in getattr(g, 'geoms', [g]) if p.geom_type == 'Polygon']
T = lambda v: round(v * 10)
flat = lambda c: [T(v) for p in c for v in p[:2]]
def rings(g, tol, least):
    return [[flat(r.coords[:-1]) for r in [p.exterior, *[h for h in p.interiors if Polygon(h).area > least]]] for p in polys(g.simplify(tol).buffer(0)) if p.area > least]

# --- zonas ---
zones, hoods = {}, []
for a in fetch('areas'):
    n = a['names']['primary']
    if a['subtype'] == 'county' and a['class'] == 'land':
        k = re.sub('^Partido del? ', '', n)
        if k in PARTIDOS: zones[k] = shape(a).buffer(0)
        elif 'Ciudad' in k: zones['CABA'] = shape(a).buffer(0)
for a in fetch('areas'):
    if a['subtype'] == 'macrohood':
        g = shape(a).buffer(0)
        if zones['CABA'].contains(g.representative_point()): hoods.append((a['names']['primary'], g))
land = unary_union([g.buffer(.4) for g in zones.values()]).buffer(-.4)
# el mapa se corta donde ya no hay gimnasios: islas del Delta y campo del sur
land = land.intersection(box(-9999, -960, 9999, 1110)); land = unary_union([p for p in polys(land) if p.area > 60])
zones = {k: g.intersection(land) for k, g in zones.items()}
core = land.buffer(-1.5)

# --- agua y verde ---
B = [at(BOX[0], BOX[3]), at(BOX[2], BOX[1])]
water = [(shape(w), w) for w in fetch('water', 'theme=base/type=water', ['names', 'subtype', 'class', 'geometry'])]
lakes = unary_union([g.buffer(0) for g, w in water if g.geom_type in ('Polygon', 'MultiPolygon') and w['class'] in ('river', 'lake', 'water', 'ocean', 'reservoir', 'lagoon', 'canal') and g.area > 3])
lines = [g.intersection(core) for g, w in water if 'Line' in g.geom_type and w['class'] == 'river' and w['names']]
streams = [l for g in lines for l in getattr(g, 'geoms', [g]) if l.geom_type == 'LineString' and l.length > 8]
green = unary_union([g.buffer(0) for g, w in ((shape(w), w) for w in fetch('landuse', 'theme=base/type=land_use', ['names', 'subtype', 'class', 'geometry'])) if w['class'] in ('park', 'golf_course', 'cemetery', 'nature_reserve', 'recreation_ground', 'protected') and 'Polygon' in g.geom_type and g.area > 5]).intersection(land)

# --- calles: se cortan donde se tocan y las esquinas dobles se juntan ---
segs = []
for r in fetch('roads2'):
    g = shape(r)
    if not g.intersects(core): continue
    g = g.intersection(core)
    for l in getattr(g, 'geoms', [g]):
        if l.geom_type == 'LineString' and l.length > .01: segs.append((r['class'], (r['names'] or {}).get('primary') or '', [(round(x, 3), round(y, 3)) for x, y in l.coords]))
seen = collections.Counter(p for _, _, c in segs for p in set(c)); ends = {p for _, _, c in segs for p in (c[0], c[-1])}
cut, P = [], {}
for cls, n, c in segs:
    a = 0
    for i in range(1, len(c)):
        if i == len(c) - 1 or seen[c[i]] > 1: cut.append((cls, n, c[a:i + 1])); a = i
idx = {}; pts = []
def nid(p):
    if p not in idx: idx[p] = len(pts); pts.append(p)
    return idx[p]
E = [[nid(c[0]), nid(c[-1]), cls, n, c] for cls, n, c in cut]
deg = collections.Counter(v for e in E for v in e[:2])
joints = [i for i in range(len(pts)) if deg[i] != 2]
up = list(range(len(pts)))
def root(i):
    while up[i] != i: up[i] = up[up[i]]; i = up[i]
    return i
size = {i: [pts[i]] for i in range(len(pts))}
tree = STRtree([Point(pts[i]) for i in joints])
pairs = sorted((math.dist(pts[joints[i]], pts[joints[j]]), joints[i], joints[j]) for i, p in enumerate(joints) for j in tree.query(Point(pts[p]).buffer(1.15)) if j > i)
for d, i, j in pairs:
    a, b = root(i), root(j)
    if a == b or d > 1.15: continue
    m = size[a] + size[b]; xs = [q[0] for q in m]; ys = [q[1] for q in m]
    if max(max(xs) - min(xs), max(ys) - min(ys)) > 2: continue
    up[b] = a; size[a] = m
RANK = ['motorway', 'trunk', 'primary', 'secondary']
def merge(E, limit):
    """Une los tramos seguidos y deja uno solo de cada par de manos paralelas."""
    while True:
        best = {}
        for a, b, cls, n, c in E:
            l = LineString(c).length
            if a == b: continue
            if a > b: a, b, c = b, a, c[::-1]
            mid = LineString(c).interpolate(.5, True); k = best.setdefault((a, b), [])
            for q in k:
                if LineString(q[4]).hausdorff_distance(LineString(c)) < limit: 
                    if RANK.index(cls) < RANK.index(q[2]): q[2] = cls
                    if not q[3]: q[3] = n
                    break
            else: k.append([a, b, cls, n, c])
        E = [e for k in best.values() for e in k]
        near = collections.defaultdict(list)
        for i, e in enumerate(E): near[e[0]].append(i); near[e[1]].append(i)
        gone, out, done = set(), [], False
        for v, l in near.items():
            if len(l) != 2 or l[0] == l[1] or gone & set(l): continue
            p, q = E[l[0]], E[l[1]]
            if p[2] != q[2] or (p[3] != q[3] and p[3] and q[3]) : continue
            A = p[4] if p[1] == v else p[4][::-1]; C = q[4] if q[0] == v else q[4][::-1]
            u, w = (p[0] if p[1] == v else p[1]), (q[1] if q[0] == v else q[0])
            if u == w: continue
            gone |= set(l); out.append([u, w, p[2], p[3] or q[3], A + C[1:]]); done = True
        E = [e for i, e in enumerate(E) if i not in gone] + out
        if not done: return E
mean = lambda m: (sum(q[0] for q in m) / len(m), sum(q[1] for q in m) / len(m))
def snap(E):
    out = []
    for a, b, cls, n, c in E:
        a, b = root(a), root(b); pa, pb = mean(size[a]), mean(size[b])
        out.append([a, b, cls, n, [pa] + [q for q in c[1:-1] if math.dist(q, pa) > .8 and math.dist(q, pb) > .8] + [pb]])
    return out
E = merge(snap(E), 1.6)
# sin callejones diminutos ni islas
def tidy(E):
    d = collections.Counter(v for e in E for v in e[:2])
    E = [e for e in E if not ((d[e[0]] == 1 or d[e[1]] == 1) and LineString(e[4]).length < 2.5)]
    adj = collections.defaultdict(list)
    for e in E: adj[e[0]].append(e[1]); adj[e[1]].append(e[0])
    left, best = set(adj), set()
    while left:
        s = {left.pop()}; todo = list(s)
        while todo:
            for v in adj[todo.pop()]:
                if v not in s: s.add(v); todo.append(v)
        left -= s
        if len(s) > len(best): best = s
    return [e for e in E if e[0] in best]
E = merge(tidy(E), 1.6)
for e in E: e[4] = list(LineString(e[4]).simplify(.12).coords)
print('calles', len(E), 'esquinas', len({v for e in E for v in e[:2]}))

# --- salida ---
wet = lakes.intersection(land)
nodes, node_at, names, out = [], {}, {'': 0}, []
def node(k, p):
    if k not in node_at: node_at[k] = len(nodes); nodes.append(p)
    return node_at[k]
for a, b, cls, n, c in E: out.append([node(a, c[0]), node(b, c[-1]), names.setdefault(n, len(names)), RANK.index(cls), flat(c[1:-1])])
x0, y0, x1, y1 = land.bounds
river = lakes.difference(land.buffer(-.2)).intersection(box(x0 - 60, y0 - 60, x1 + 160, y1 + 60))
c = lambda g: [T(v) for v in (g.representative_point().x, g.representative_point().y)]
parts = lambda g: getattr(g, 'geoms', [g])
world = dict(unit=UNIT, origin=[LON0, LAT0], region=rings(land, .5, 60), river=rings(river.intersection(land.buffer(.2).union(river.buffer(-6).buffer(7))), 1.2, 150), lakes=rings(wet.intersection(land), .4, 8), parks=rings(green.difference(wet.buffer(.2)), .5, 8),
  streams=[flat(l.simplify(.4).coords) for g in streams for l in parts(g.intersection(land.buffer(-2))) if l.length > 4],
  zones=[dict(n=k, c=c(g), r=rings(g, .5, 40)) for k, g in zones.items() if k != 'CABA'] + [dict(n=k, caba=1, c=c(g), r=rings(g, .3, 8)) for k, g in hoods],
  names=list(names), nodes=flat(nodes), edges=out, obelisco=[T(v) for v in at(-58.3816, -34.6037)])
f = os.path.join(DATA, 'mundo.json'); json.dump(world, open(f, 'w'), ensure_ascii=False, separators=(',', ':'))
print({k: len(json.dumps(v, separators=(',', ':'))) for k, v in world.items() if isinstance(v, (list, dict))}, os.path.getsize(f), 'nodos', len(nodes), 'tramos', len(out), 'limites', land.bounds)
