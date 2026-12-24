"""Baja lo que necesita build_city.py. Uso: python3 scripts/fetch_city.py /tmp/ov   (unos 12 GB en disco)
- seg, use, wat, rail .parquet: calles, usos del suelo, agua y vías de Overture Maps.
- hu/*.npy: altura y presencia de edificios, de Google Open Buildings 2.5D Temporal (2023, CC BY 4.0), a 2 m.
- t/*.npy: altura de copas de árboles, de Meta y WRI (CC BY 4.0), a 1,2 m.
Hace falta: pip install pyarrow rasterio numpy"""
import os, re, sys, urllib.parse, urllib.request
from concurrent.futures import ThreadPoolExecutor
import numpy as np, pyarrow.compute as pc, pyarrow.dataset as ds, pyarrow.fs as pafs, pyarrow.parquet as pq, rasterio
from rasterio.enums import Resampling
from rasterio.warp import transform_bounds
from rasterio.windows import Window

WORK = sys.argv[1] if len(sys.argv) > 1 else '/tmp/ov'
VERSION, BOX = '2026-12-16.0', (-59.05, -35.05, -57.85, -34.25)
os.environ.update(GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR', GDAL_HTTP_MAX_RETRY='5', GDAL_HTTP_RETRY_DELAY='1')

def overture(name, path, cols, only=None):
    f = f'{WORK}/{name}.parquet'
    if os.path.exists(f): return
    s3 = pafs.S3FileSystem(anonymous=True, region='us-west-2', proxy_options=os.environ.get('HTTPS_PROXY')); b = lambda k: pc.field('bbox', k)
    q = (b('xmax') > BOX[0]) & (b('xmin') < BOX[2]) & (b('ymax') > BOX[1]) & (b('ymin') < BOX[3])
    if only: q &= pc.field('subtype') == only
    pq.write_table(ds.dataset(f'overturemaps-us-west-2/release/{VERSION}/{path}/', filesystem=s3, format='parquet').to_table(filter=q, columns=cols), f, compression='zstd'); print(name, flush=True)

BUCKET = 'open-buildings-temporal-data'
CELLS = ('95a2c', '95a34', '95bb4', '95bcc', '95bd4')  # las celdas S2 que cubren CABA y GBA
def sheets():
    out = set()
    for cell in CELLS:
        page = ''
        while page is not None:
            x = urllib.request.urlopen(f'https://storage.googleapis.com/{BUCKET}?list-type=2&prefix=v1/geotiffs/{cell}_2023' + (f'&continuation-token={page}' if page else '')).read().decode()
            out |= {k for k in re.findall('<Key>(.*?)</Key>', x) if k.endswith('.tif')}; n = re.search('<NextContinuationToken>(.*?)<', x); page = urllib.parse.quote(n[1], safe='') if n else None
    return sorted(out)
def heights(name):
    with rasterio.open(f'/vsicurl/https://storage.googleapis.com/{BUCKET}/{name}') as d:
        if d.crs.to_epsg() != 32721: return
        b = transform_bounds(d.crs, 4326, *d.bounds); f = f'{WORK}/hu/32721_{int(d.bounds.left)}_{int(d.bounds.top)}.npy'
        if b[2] < BOX[0] or b[0] > BOX[2] or b[3] < BOX[1] or b[1] > BOX[3] or os.path.exists(f): return
        h, p = (np.nan_to_num(d.read(i, out_shape=(6250, 6250), resampling=Resampling.average)) for i in (2, 3))
        np.save(f, np.stack([np.clip(h * 2, 0, 255), np.clip(p * 200, 0, 200)]).astype('u1')); print(f, flush=True)

CHM = '/vsicurl/https://dataforgood-fb-data.s3.amazonaws.com/forests/v1/alsgedi_global_v6_float/chm/%s.tif'
def crowns(job):
    q, r0, r1, c0, c1 = job; f = f'{WORK}/t/{q}_{r0}_{c0}.npy'
    if os.path.exists(f): return
    with rasterio.open(CHM % q) as d: np.save(f, d.read(1, window=Window(c0, r0, c1 - c0, r1 - r0))); print(f, flush=True)

for d in ('hu', 't'): os.makedirs(f'{WORK}/{d}', exist_ok=True)
overture('seg', 'theme=transportation/type=segment', ['id', 'class', 'names', 'road_flags', 'geometry'], 'road')
overture('rail', 'theme=transportation/type=segment', ['id', 'class', 'geometry'], 'rail')
overture('use', 'theme=base/type=land_use', ['id', 'subtype', 'class', 'geometry']); overture('wat', 'theme=base/type=water', ['id', 'subtype', 'class', 'geometry'])
with ThreadPoolExecutor(12) as x: list(x.map(heights, sheets()))
W, jobs = transform_bounds(4326, 3857, *BOX), []
for q in ('210321122', '210321302', '210321301', '210321303', '210321123', '210321300'):
    with rasterio.open(CHM % q) as d:
        s = d.res[0]; c0, c1 = max(0, int((W[0] - d.bounds.left) / s)), min(65536, int((W[2] - d.bounds.left) / s)); r0, r1 = max(0, int((d.bounds.top - W[3]) / s)), min(65536, int((d.bounds.top - W[1]) / s))
        if c1 > c0 and r1 > r0: jobs += [(q, r, min(r1, r + 4096), c0, c1) for r in range(r0, r1, 4096)]
with ThreadPoolExecutor(8) as x: list(x.map(crowns, jobs))
