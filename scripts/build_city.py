"""Arma la ciudad real, de cerca: apps/web/data/ciudad/*.bin (un archivo cada 1200 m) y su índice.
Uso: python3 scripts/build_city.py /tmp/ov [casa]   (con "casa", solo la manzana de La Cueva; la carpeta de trabajo que llena scripts/fetch_city.py)
- Calles, con su nombre: Overture Maps / OpenStreetMap.
- Edificios: alturas medidas en fotos satelitales (Google Open Buildings 2.5D Temporal, 2023), tomadas en una
  grilla de medio lote (4,33 m) alineada con cada manzana.
- Árboles: mapa de altura de copas de Meta y WRI, también hecho con fotos satelitales.
Las posiciones van en décimos de unidad; una unidad son 3 metros. x crece al este y z al sur."""
import collections, glob, gzip, json, math, os, re, sys, unicodedata
from functools import lru_cache
from multiprocessing import Pool
import numpy as np, pyarrow.parquet as pq, shapely
from pyproj import Transformer
from shapely import STRtree, from_wkb
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import polygonize, unary_union

WORK = sys.argv[1] if len(sys.argv) > 1 else '/tmp/ov'
HERE = os.path.dirname(os.path.abspath(__file__)); DATA = os.path.join(HERE, '..', 'apps', 'web', 'data'); OUT = os.path.join(DATA, 'ciudad')
U, LON0, LAT0, KY = 3, -58.4703, -34.61854, 111320
KX = KY * math.cos(math.radians(LAT0))
TILE, CELL = 1200, 4.33          # metros
KINDS = ['motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'residential', 'pedestrian']
KIND = {**{k: i for i, k in enumerate(KINDS)}, 'living_street': 5, 'unclassified': 5}
WIDE = [11, 12, 12, 11, 9.5, 8.4, 6]   # medio ancho de línea a línea, cuando no se puede medir
LEFT = {'22': (-6574807.425, -3991847.365), '23': (-6496535.908, -3991847.365), '00': (-6574807.425, -4070118.882), '01': (-6496535.908, -4070118.882), '02': (-6574807.425, -4148390.399), '03': (-6496535.908, -4148390.399)}
PIX = 1.1943285669558747

def metres(g): return shapely.transform(g, lambda c: np.column_stack([(c[:, 0] - LON0) * KX, (LAT0 - c[:, 1]) * KY]))
def lonlat(x, y): return LON0 + np.asarray(x) / KX, LAT0 - np.asarray(y) / KY

# --- las dos fotos medidas: alturas y árboles -------------------------------------------
utm = Transformer.from_crs(4326, 32721, always_xy=True); web = Transformer.from_crs(4326, 3857, always_xy=True)
SHEETS = [(p, *map(int, os.path.basename(p)[:-4].split('_')[1:])) for p in glob.glob(f'{WORK}/hu/32721_*.npy')]
@lru_cache(12)
def sheet(p): return np.load(p, mmap_mode='r')
def heights(x, y):
    """Altura (m) y presencia de edificio (0 a 1) en cada punto. Las fotos están corridas unos 3 m respecto de las calles."""
    x, y = np.asarray(x, float), np.asarray(y, float)
    if x.size: sx, sy = SHIFT.get((x.flat[0] // AREA, y.flat[0] // AREA), SHIFT.get(None, (0, 0))); x, y = x + sx, y + sy
    E, N = utm.transform(*lonlat(x, y)); h = np.zeros(E.shape, 'f4'); pr = np.zeros(E.shape, 'f4')
    if not E.size: return h, pr
    for p, l, t in SHEETS:
        if E.max() < l or E.min() > l + 12500 or N.max() < t - 12500 or N.min() > t: continue
        c = ((E - l) / 2).astype(int); r = ((t - N) / 2).astype(int); m = (c >= 0) & (c < 6250) & (r >= 0) & (r < 6250) & (pr == 0)
        if m.any(): a = sheet(p); h[m] = a[0][r[m], c[m]] / 2; pr[m] = a[1][r[m], c[m]] / 200
    return h, pr
SHIFT, AREA = {}, 6000
CROWNS = [(p, *os.path.basename(p)[:-4].split('_')) for p in glob.glob(f'{WORK}/t/*.npy')]
def crowns(x0, y0, x1, y1):
    """Copas de árboles: [x, y, altura], una por cada máximo local."""
    lo, la = lonlat([x0, x1], [y1, y0]); X, Y = web.transform(lo, la); out = []
    for p, q, r0, c0 in CROWNS:
        L, T = LEFT[q[-2:]]; L += int(c0) * PIX; T -= int(r0) * PIX; a = np.load(p, mmap_mode='r')
        c = [int((v - L) / PIX) for v in X]; r = [int((T - v) / PIX) for v in (Y[1], Y[0])]
        c = [max(0, c[0]), min(a.shape[1], c[1])]; r = [max(0, r[0]), min(a.shape[0], r[1])]
        if c[1] - c[0] < 12 or r[1] - r[0] < 12: continue
        b = np.asarray(a[r[0]:r[1], c[0]:c[1]]); n, m = b.shape[0] // 5, b.shape[1] // 5; b = b[:n * 5, :m * 5].reshape(n, 5, m, 5).max((1, 3)).astype(int)
        w = np.pad(b, 1); near = np.max([w[i:n + i, j:m + j] for i in range(3) for j in range(3) if (i, j) != (1, 1)], 0)
        k = (b >= 3) & (b >= near) & ((b > near) | ((np.add.outer(np.arange(n), np.arange(m)) % 2) == 0)); i, j = np.nonzero(k)
        lon, lat = web.transform(L + (c[0] + j * 5 + 2.5) * PIX, T - (r[0] + i * 5 + 2.5) * PIX, direction='INVERSE')
        out.append(np.column_stack([(lon - LON0) * KX, (LAT0 - lat) * KY, b[i, j]]))
    return np.concatenate(out) if out else np.zeros((0, 3))

# --- calles: cortadas donde se tocan ------------------------------------------------------
SHORT = [('Estado Plurinacional de Bolivia', 'Bolivia'), ('Avenida ', 'Av. '), ('General ', 'Gral. '), ('Presidente ', 'Pte. '), ('Doctor ', 'Dr. '), ('Coronel ', 'Cnel. '), ('Teniente ', 'Tte. '), ('Capitán ', 'Cap. '), ('Ingeniero ', 'Ing. ')]
def streets():
    t = pq.read_table(f'{WORK}/seg.parquet', columns=['class', 'names', 'road_flags', 'geometry']).to_pylist(); E = []; seen = collections.Counter(); keep = []
    for r in t:
        k = KIND.get(r['class'])
        flags = {v for f in r['road_flags'] or [] for v in f['values'] or []}
        if k is None or flags & {'is_tunnel', 'is_under_construction', 'is_abandoned', 'is_indoor'}: continue
        if k == 0: up = 1
        else: up = 0
        n = r['names']; n = (n.get('primary') if isinstance(n, dict) else n) or ''
        if 'is_link' in flags: n = ''
        c = [(round(x), round(y)) for x, y in metres(from_wkb(r['geometry'])).coords]; c = [p for i, p in enumerate(c) if not i or p != c[i - 1]]
        if len(c) < 2: continue
        keep.append((k, n, c, up))
        if not up: seen.update(set(c))
    for k, n, c, up in keep:
        a = 0
        for i in range(1, len(c)):
            if i == len(c) - 1 or (not up and seen[c[i]] > 1): E.append([k, n, c[a:i + 1], up]); a = i
    return E

def plain(s): return re.sub(r'[^a-z0-9 ]', ' ', unicodedata.normalize('NFD', s).encode('ascii', 'ignore').decode().lower())
def key(s): return {w for w in plain(s).split() if w not in ('av', 'avenida', 'avda', 'calle', 'general', 'gral', 'gdor', 'gobernador', 'doctor', 'dr', 'de', 'la', 'el', 'los', 'las', 'del', 'presidente', 'pte', 'pres', 'coronel', 'cnel', 'san', 'santa', 'jose', 'juan') and not w.isdigit() and len(w) > 1}

def measure(E):
    """Medio ancho de cada calle: hasta dónde llegan los edificios de cada lado."""
    k, n, c, up = E; l = LineString(c)
    if up or l.length < 45: return None
    d = np.arange(14, l.length - 14, 4); p = np.array([l.interpolate(v).coords[0] for v in d]); q = np.array([l.interpolate(v + 1).coords[0] for v in d]); u = q - p; u /= np.maximum(np.hypot(*u.T), .01)[:, None]
    w = np.arange(1, 24, 1.0); best = []
    for s in (1, -1):
        X = p[:, 0, None] - u[:, 1, None] * w * s; Y = p[:, 1, None] + u[:, 0, None] * w * s; h, pr = heights(X, Y); m = pr.mean(0); hit = np.nonzero(m > .32)[0]
        if len(hit) and hit[0]: best.append(w[hit[0]] - .3)
    if len(best) < 2: return None
    return sum(best) / 2, (best[0] - best[1]) / 2, -u[:, 1].mean(), u[:, 0].mean()  # medio ancho, y cuánto queda corrido el eje
def drift(M, mid):
    """Cuánto están corridas las fotos en cada zona de 6 km: lo que centra los ejes de las calles entre los edificios."""
    by = collections.defaultdict(list)
    for m, p in zip(M, mid):
        if m and abs(m[1]) < 8: by[p[0] // AREA, p[1] // AREA].append(m); by[None].append(m)
    for k, v in by.items():
        if len(v) < 60: continue
        R = np.array(v); A, b = R[:, 2:], R[:, 1]; w = np.ones(len(b))
        for _ in range(10): s = np.linalg.lstsq(A * w[:, None], b * w, rcond=None)[0]; w = 1 / np.sqrt(np.maximum(np.abs(A @ s - b), .5))
        SHIFT[k] = tuple(s)
    print('corrimiento de las fotos', len(SHIFT), 'zonas; general', np.round(SHIFT[None], 1))

# --- cada cuadrado de 1200 m ---------------------------------------------------------------
G = {}
def crisp(H):
    """Devuelve el filo a las torres, que en la foto se ven borrosas: a cada celda, el promedio del rincón vecino más parejo."""
    P = np.pad(H, 1, mode='edge'); best = np.full(H.shape, np.inf); out = H.copy(); n, m = H.shape
    for i in (0, 1):
        for j in (0, 1):
            q = np.stack([P[i + a:i + a + n, j + b:j + b + m] for a in (0, 1) for b in (0, 1)]); v = q.std(0); k = v < best - 1e-6; best[k] = v[k]; out[k] = q.mean(0)[k]
    return np.where(H > 9, out, H)
def grid(poly, turn, carve):
    """Los pisos de cada medio lote de una manzana, como texto."""
    c, s = math.cos(turn), math.sin(turn); P = np.array(poly.exterior.coords); a = P[:, 0] * c + P[:, 1] * s; b = -P[:, 0] * s + P[:, 1] * c
    a0, b0, w, h = a.min(), b.min(), np.ptp(a), np.ptp(b); n, m = max(1, round(w / CELL)), max(1, round(h / CELL)); da, db = w / n, h / m
    A, B = np.meshgrid(a0 + (np.arange(n) + .5) * da, b0 + (np.arange(m) + .5) * db); X, Y = A * c - B * s, A * s + B * c
    H, R = zip(*[heights(X + (i * c - j * s), Y + (i * s + j * c)) for i, j in ((-1, -1), (1, 1), (0, 0))]); H = np.mean(H, 0); R = np.mean(R, 0)
    if min(n, m) > 3: H = crisp(H)
    f = np.where(R > .27, np.clip(np.round(H / 3.1), 1, 60), 0).astype(int)
    f[~shapely.contains_xy(poly.buffer(.6), X, Y)] = 0
    for q in carve: f[shapely.contains_xy(q, X, Y)] = 0
    # una celda suelta y más alta que sus vecinas es ruido de la medición
    return a0, b0, da, db, n, m, f, X, Y
T = lambda v: int(round(v / U * 10))
def flat(c, x0, y0): return [v for p in c for v in (T(p[0] - x0), T(p[1] - y0))]
def tile(ij):
    i, j = ij; x0, y0 = i * TILE, j * TILE; me = box(x0, y0, x0 + TILE, y0 + TILE); wide = me.buffer(420, join_style=2)
    if not G['land'].intersects(me): return None
    near = [k for k in G['tree'].query(wide)]; E = G['E']; lines = [LineString(E[k][2]) for k in near if not E[k][3]]
    mine = [k for k in near if me.covers(Point(G['mid'][k])) and G['mid'][k][0] < x0 + TILE and G['mid'][k][1] < y0 + TILE]
    names = {}; edges = []
    for k in mine:
        kind, n, c, up = E[k]; edges.append([kind, names.setdefault(n, len(names)), round(G['half'][k] / U * 10), *flat(c, x0, y0)])
    faces = list(polygonize(unary_union([*[l.intersection(wide) for l in lines], wide.exterior]))); road = unary_union([LineString(E[k][2]).buffer(G['half'][k], cap_style=1, quad_segs=2) for k in near if not E[k][3]]) if near else Polygon()
    green = [G['green'][k] for k in G['gtree'].query(me)]; green = unary_union(green) if green else Polygon(); wet = [G['wet'][k] for k in G['wtree'].query(me)]; wet = unary_union(wet) if wet else Polygon()
    carve = [G['carve'][k] for k in G['ctree'].query(wide)]
    blocks, parts, high = [], [], 0; gaps = []
    for f in faces:
        b = f.bounds
        if b[2] - b[0] > 380 or b[3] - b[1] > 380 or not wide.buffer(-1).covers(f):
            f = f.intersection(me)
            if f.is_empty: continue
            f = [q for a in range(3) for d in range(3) for q in shapely.get_parts(f.intersection(box(x0 + a * 400, y0 + d * 400, x0 + a * 400 + 400, y0 + d * 400 + 400)))]
        else:
            q = f.centroid
            if not (x0 <= q.x < x0 + TILE and y0 <= q.y < y0 + TILE): continue
            f = [f]
        for q in f:
            if q.geom_type != 'Polygon': continue
            for p in shapely.get_parts(q.difference(road)):
                if p.geom_type == 'Polygon' and p.area > 60: parts.append(p)
    land = G['land']
    for p in parts:
        if not land.intersects(p): continue
        if not land.covers(p): p = max(shapely.get_parts(p.intersection(land)), key=lambda q: q.area)
        if wet.intersects(p):
            p = p.difference(wet)
            if p.is_empty: continue
            p = max(shapely.get_parts(p), key=lambda q: q.area)
        p = Polygon(p.exterior).simplify(.7)
        if p.geom_type != 'Polygon' or p.area < 60: continue
        q = p.buffer(-3, join_style=2)
        if q.geom_type == 'Polygon' and not q.is_empty: # ochavas
            q = q.buffer(3, join_style=3)
            if q.geom_type == 'Polygon' and q.area > p.area * .8: p = q.simplify(.5)
        c = np.array(p.exterior.coords); d = np.diff(c, axis=0); l = np.hypot(*d.T); a = np.arctan2(d[:, 1], d[:, 0]) * 4; turn = math.atan2((np.sin(a) * l).sum(), (np.cos(a) * l).sum()) / 4
        a0, b0, da, db, n, m, f, X, Y = grid(p, turn, [q for q in carve if q.intersects(p)])
        part = p.intersection(green).area / p.area if green.intersects(p) else 0; built = (f > 0).sum() * da * db / p.area
        kind = 1 if part > .5 else 0 if built > .3 else 2  # 1 parque, 2 campo abierto o jardines
        high = max(high, f.max()); s = ''
        if f.any(): s = ''.join(chr(48 + v) if v < 44 else chr(49 + v) for v in f.ravel())
        A, B = a0 * math.cos(turn) - b0 * math.sin(turn), a0 * math.sin(turn) + b0 * math.cos(turn)
        blocks.append([kind, round(turn * 1000), T(A - x0), T(B - y0), n, m, round(da / U * 1000), round(db / U * 1000), s, flat(p.exterior.coords[:-1], x0, y0)]); gaps.append((p, f, a0, b0, da, db, turn))
    # árboles: sobre edificios no van; en la calle, a la vereda
    tr = crowns(x0, y0, x0 + TILE, y0 + TILE); trees = []
    if len(tr):
        tr = tr[land.covers(shapely.points(tr[:, :2]))] if len(tr) else tr
        h, pr = heights(tr[:, 0], tr[:, 1]); tr = tr[(pr < .35) | (tr[:, 2] > h + 3)]
        axis = [LineString(E[k][2]) for k in near if not E[k][3]]; ax = STRtree(axis) if axis else None; ks = [k for k in near if not E[k][3]]
        for x, y, hh in tr:
            if ax is not None:
                k = int(ax.nearest(Point(x, y))); q = axis[k].interpolate(axis[k].project(Point(x, y))); d = math.dist((x, y), (q.x, q.y)); w = G['half'][ks[k]] - 1.6
                if d < w + 1.6 and ks is not None:
                    if E[ks[k]][0] == 6: pass
                    elif d < .3: continue
                    else: x, y = q.x + (x - q.x) / d * w, q.y + (y - q.y) / d * w
            if any(q.contains(Point(x, y)) for q in carve): continue
            trees.append((T(x - x0), T(y - y0), int(hh)))
        got, out = set(), []
        for x, y, hh in sorted(trees, key=lambda t: -t[2]): # sin encimarse
            c = (x // 14, y // 14)
            if any((c[0] + a, c[1] + b) in got for a, b in ((0, 0), (1, 0), (0, 1), (-1, 0), (0, -1))): continue
            got.add(c); out += [x, y, hh]
        trees = out
    poly = lambda g, least: [[flat(r.coords[:-1], x0, y0) for r in (p.exterior, *p.interiors)] for p in shapely.get_parts(g) if p.geom_type == 'Polygon' and p.area > least]
    rails = [flat(l.coords, x0, y0) for k in G['rtree'].query(me) for l in shapely.get_parts(G['rail'][k].intersection(me)) if l.geom_type == 'LineString' and l.length > 3]
    if not edges and not any(b[8] for b in blocks): return None
    d = dict(n=list(names), e=edges, b=blocks, t=trees, w=poly(wet.intersection(me).simplify(1.5), 60), r=rails)
    raw = gzip.compress(json.dumps(d, ensure_ascii=False, separators=(',', ':')).encode(), 9, mtime=0)
    open(f'{OUT}/{i}_{j}.bin', 'wb').write(raw); return [i, j, len(raw), len(blocks), sum(len(b[8]) - b[8].count('0') for b in blocks), len(trees) // 3, int(high)]

# --- cada gimnasio en su dirección -----------------------------------------------------------
def places(world):
    gyms = json.load(open(f'{DATA}/gimnasios.json'))['gimnasios']; E, tree = G['E'], G['tree']; out, sq, taken = {}, [], []
    lines = G['lines']; far = []
    for g in [gyms[0], dict(id='luna', p=[-58.3687, -34.6021], R=6, a='Av. Eduardo Madero 470'), *gyms[1:]]:
        x, y = (g['p'][0] - LON0) * KX, (LAT0 - g['p'][1]) * KY; p = Point(x, y)
        if g.get('casa'): # la esquina de Gaona y Bolivia, del lado sudeste; el local da a Gaona
            near = [k for k in tree.query(p.buffer(60)) if not E[k][3]]; gao = min((k for k in near if 'Gaona' in E[k][1]), key=lambda k: lines[k].distance(p)); bol = min((k for k in near if 'Bolivia' in E[k][1]), key=lambda k: lines[k].distance(p))
            corner = next(q for q in E[gao][2] if any(E[k][1] and 'Bolivia' in E[k][1] and q in (E[k][2][0], E[k][2][-1]) for k in near) and math.dist(q, (x, y)) < 30)
            along = lambda word, dx: max(((e[0] - corner[0], e[1] - corner[1]) for k in near if word in E[k][1] and corner in (E[k][2][0], E[k][2][-1]) for e in [E[k][2][1] if E[k][2][0] == corner else E[k][2][-2]]), key=lambda v: (v[0] * dx[0] + v[1] * dx[1]) / math.hypot(*v))
            u, v = along('Gaona', (1, -.6)), along('Bolivia', (.3, 1)); u, v = [(q[0] / math.hypot(*q), q[1] / math.hypot(*q)) for q in (u, v)]
            hu, hv = G['half'][gao], G['half'][bol]; s = abs(u[0] * v[1] - u[1] * v[0]); inn = (corner[0] + (u[0] * hv + v[0] * hu) / s, corner[1] + (u[1] * hv + v[1] * hu) / s) # la esquina del lote
            # el frente del local es la línea de Gaona y su costado derecho la esquina; el salón queda 5,7 m adentro
            o = (u[1], -u[0]) if u[1] * v[0] - u[0] * v[1] < 0 else (-u[1], u[0]); R = 5.7; c = (inn[0] + u[0] * R - o[0] * R, inn[1] + u[1] * R - o[1] * R); door = (c[0] + o[0] * (R + 1.8), c[1] + o[1] * (R + 1.8))
            print('La Cueva: esquina', corner, 'lote', inn, 'medios anchos', hu, hv, 'centro', c)
        else:
            R = g.get('R', 3.5); w = key(re.split(r'\d', g.get('a', ''))[0]) if g.get('a') else set(); best = None
            near = [int(k) for k in tree.query(p.buffer(140)) if not E[k][3] and lines[k].length > 16] or [int(k) for k in tree.query(p.buffer(900)) if not E[k][3] and lines[k].length > 16]
            named = [k for k in near if w and w & key(E[k][1])]
            order = sorted(named, key=lambda k: lines[k].distance(p))[:3] + sorted(near, key=lambda k: lines[k].distance(p))[:12]
            for k in order:
                l = lines[k]; at = l.project(p); hw = G['half'][k]
                for step in range(0, 40):
                    s = at + (step + 1) // 2 * 3.5 * (1 if step % 2 else -1)
                    if s < 6 + R or s > l.length - 6 - R: 
                        if step or l.length > 2 * (6 + R): continue
                        s = l.length / 2
                    q, e = l.interpolate(s), l.interpolate(s + .5) if s + .5 < l.length else l.interpolate(s - .5); u = np.array([e.x - q.x, e.y - q.y]); u /= np.hypot(*u); n = np.array([-u[1], u[0]])
                    if n @ np.array([x - q.x, y - q.y]) < 0: n = -n
                    c = (q.x + n[0] * (hw + R), q.y + n[1] * (hw + R))
                    if any(math.dist(c, t[:2]) < R + t[2] + .3 for t in taken): continue
                    if any(lines[m].distance(Point(c)) < G['half'][m] + R - .4 for m in tree.query(Point(c).buffer(30)) if m != k and not E[m][3]): continue
                    d = math.dist(c, (x, y)); best = (c, (-n[0], -n[1]), (q.x + n[0] * (hw - 1.8), q.y + n[1] * (hw - 1.8)), d); break
                if best: break
            if not best: print('sin lugar', g['id']); k = near[0]; q = lines[k].interpolate(lines[k].project(p)); best = ((x, y), (0, 1), (q.x, q.y), 0)
            c, o, door, d = best; far.append(d)
        taken.append((*c, R)); a = math.atan2(o[1], o[0]); z = R + (.4 if not g.get('casa') else 0); f, r = (math.cos(a), math.sin(a)), (-math.sin(a), math.cos(a))
        if g.get('casa'): w, d = (u[0] * 16.5, u[1] * 16.5), (v[0] * 18, v[1] * 18); a = (inn[0] - (u[0] + v[0]) * 3, inn[1] - (u[1] + v[1]) * 3); sq.append(Polygon([a, (inn[0] + w[0] - v[0] * 3, inn[1] + w[1] - v[1] * 3), (inn[0] + w[0] + d[0], inn[1] + w[1] + d[1]), (inn[0] + d[0] - u[0] * 3, inn[1] + d[1] - u[1] * 3)]))
        else: sq.append(Polygon([(c[0] + f[0] * i + r[0] * j, c[1] + f[1] * i + r[1] * j) for i, j in ((-z, -z), (-z, z), (z, z), (z, -z))]))
        out[g['id']] = [T(c[0]), T(c[1]), round(o[0] * 1000), round(o[1] * 1000), T(door[0]), T(door[1])]
    far.sort(); print('del punto al lugar, en metros: mediana', round(far[len(far) // 2]), 'p90', round(far[len(far) * 9 // 10]), 'peor', round(far[-1])); return out, sq

def main():
    os.makedirs(OUT, exist_ok=True); world = json.load(open(f'{DATA}/mundo.json')); k = world['unit'] / 10
    land = unary_union([Polygon([(r[0][i] * k, r[0][i + 1] * k) for i in range(0, len(r[0]), 2)], [[(h[i] * k, h[i + 1] * k) for i in range(0, len(h), 2)] for h in r[1:]]).buffer(0) for r in world['region']]); shapely.prepare(land)
    E = streets(); lines = [LineString(e[2]) for e in E]; print('tramos', len(E), flush=True)
    def layer(f, ok, col=None):
        t = pq.read_table(f'{WORK}/{f}.parquet').to_pylist(); return [q for r in t if ok(r) for q in shapely.get_parts(shapely.make_valid(metres(from_wkb(r['geometry']))))]
    GREEN = {'park', 'garden', 'recreation_ground', 'playground', 'golf_course', 'cemetery', 'nature_reserve', 'grass', 'pitch', 'dog_park', 'plaza', 'fairway', 'meadow', 'track'}
    green = [q for q in layer('use', lambda r: r['class'] in GREEN) if q.geom_type == 'Polygon' and q.area > 150]; wet = [q for q in layer('wat', lambda r: r['class'] in ('river', 'water', 'pond', 'canal', 'lake', 'reservoir', 'basin', 'lagoon', 'ocean')) if q.geom_type == 'Polygon' and q.area > 80]; rail = [q for q in layer('rail', lambda r: r['class'] == 'standard_gauge' or r['class'] == 'light_rail') if q.geom_type == 'LineString']
    G.update(E=E, lines=lines, tree=STRtree(lines), mid=[l.interpolate(.5, normalized=True).coords[0] for l in lines], land=land, green=green, gtree=STRtree(green), wet=wet, wtree=STRtree(wet), rail=rail, rtree=STRtree(rail))
    with Pool(4) as p: W = p.map(measure, E, 2000)
    drift(W, G['mid']); W = [m and m[0] for m in W]
    # la mediana por calle y zona: una misma calle no cambia de ancho en cada cuadra
    by = collections.defaultdict(list)
    for e, w, m in zip(E, W, G['mid']):
        if w: by[e[1], e[0], m[0] // 1500, m[1] // 1500].append(w); by[e[0]].append(w)
    print('medio ancho medido por clase', {KINDS[c]: round(float(np.median(by[c])), 1) for c in range(7) if by.get(c)})
    G['half'] = [WIDE[e[0]] if e[3] else min(max(float(np.median(v)) if len(v := by.get((e[1], e[0], m[0] // 1500, m[1] // 1500), [])) > 1 and e[1] else WIDE[e[0]], 5.4), 17) for e, m in zip(E, G['mid'])]
    gyms, sq = places(world); G['carve'] = sq; G['ctree'] = STRtree(sq)
    b = land.bounds; todo = [(i, j) for i in range(math.floor(b[0] / TILE), math.floor(b[2] / TILE) + 1) for j in range(math.floor(b[1] / TILE), math.floor(b[3] / TILE) + 1)]
    todo.sort(key=lambda t: (max(abs(t[0] // 6), abs(t[1] // 6)), t[0] // 6, t[1] // 6, t))  # del centro hacia afuera
    if sys.argv[2:] == ['casa']: old = json.load(open(f'{DATA}/ciudad.json')); old['gyms'] = gyms; json.dump(old, open(f'{DATA}/ciudad.json', 'w'), separators=(',', ':'))
    else: json.dump(dict(unit=U, tile=TILE // U, tiles=[f'{i}_{j}' for i, j in todo], gyms=gyms), open(f'{DATA}/ciudad.json', 'w'), separators=(',', ':'))
    if sys.argv[2:] == ['casa']: # solo la manzana de La Cueva
        x, y = gyms['la-cueva'][:2]; print(tile((x * U // 10 // TILE, y * U // 10 // TILE))); return
    if len(sys.argv) > 2: n = int(sys.argv[2]); todo = [t for t in todo if max(abs(t[0]), abs(t[1])) <= n]
    done = []
    with Pool(4) as p:
        for r in p.imap_unordered(tile, todo, 4):
            if r: done.append(r)
            if r and not len(done) % 100: print(len(done), 'de', len(todo), sum(d[2] for d in done) // 1000, 'KB', flush=True)
    done.sort(); json.dump(dict(unit=U, tile=TILE // U, tiles=[f'{d[0]}_{d[1]}' for d in done], gyms=gyms), open(f'{DATA}/ciudad.json', 'w'), separators=(',', ':'))
    print('archivos', len(done), 'MB', sum(d[2] for d in done) / 1e6, 'manzanas', sum(d[3] for d in done), 'lotes edificados', sum(d[4] for d in done), 'árboles', sum(d[5] for d in done), 'más alto', max(d[6] for d in done), 'pisos')
main()
