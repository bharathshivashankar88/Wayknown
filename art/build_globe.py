"""Paints the globe on Home to match the stamps: every country in one of seven quiet map colours with an inked
border, the open ones in stamp gold, mountains shaded, a teal sea with fine lines along the coasts. The engraver's lines themselves are drawn by the shader in
src/lib/earth.ts, from how dark this picture is, so they stay sharp at any size.
  python3 art/build_globe.py ne_10m_admin_0_countries_ind.geojson earth-topology.png earth-blue-marble.jpg
Writes public/art/earth/: earth.webp (4096 wide), earth-small.webp (2048) and names.json (where each country's name stands;
the names themselves are written by src/lib/names.ts, all in one size). The country map for taps (ids*) comes from build_earth.py.
Forests, sea floor and heights: NASA, from the npm package three-globe. Coasts: Natural Earth's India-view file."""
import json, os, sys
import cairocffi as cairo
import cv2
import numpy as np

W, H = 4096, 2048
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../public/art/earth')
geo, topo, marble = sys.argv[1:4]
hexed = lambda s: np.array([int(s[i:i + 2], 16) for i in (5, 3, 1)], np.float32) / 255
blur = lambda a, s: cv2.GaussianBlur(a, (0, 0), s)
step = lambda a, lo, hi: np.clip((a - lo) / (hi - lo), 0, 1)


def sheet(draw, form=cairo.FORMAT_A8):
    s = cairo.ImageSurface(form, W, H); c = cairo.Context(s); c.set_fill_rule(cairo.FILL_RULE_EVEN_ODD); c.set_line_join(cairo.LINE_JOIN_ROUND)
    draw(c); s.flush(); d = np.frombuffer(bytes(s.get_data()), np.uint8)
    return (d.reshape(H, s.get_stride())[:, :W] if form == cairo.FORMAT_A8 else d.reshape(H, W, 4)[..., :3]).astype(np.float32) / 255


def trace(c, f):
    g = f['geometry']
    for poly in g['coordinates'] if g['type'] == 'MultiPolygon' else [g['coordinates']]:
        for ring in poly:
            for k, pt in enumerate(ring): (c.line_to if k else c.move_to)((pt[0] + 180) / 360 * W, (90 - pt[1]) / 180 * H)
            c.close_path()


iso = lambda f: f['properties']['ISO_A2_EH']
mask = lambda codes=None: sheet(lambda c: [(trace(c, f), c.fill()) for f in feats if not codes or iso(f) in codes])


feats = sorted(json.load(open(geo))['features'], key=lambda f: iso(f) == 'IN')  # India last, on top
TINTS = ['#dcc08a', '#c98f6c', '#a9b586', '#8fb0a4', '#d6a79a', '#c7b7d0', '#b8a07a']
OPEN = ['JP', 'IN', 'IT', 'EG', 'BR', 'MX']
land, ice = mask(), blur(mask(['GL', 'AQ']), 2)
real = cv2.resize(cv2.imread(marble), (W, H), interpolation=cv2.INTER_AREA).astype(np.float32) / 255
high = blur(cv2.resize(cv2.imread(topo, 0), (W, H), interpolation=cv2.INTER_CUBIC).astype(np.float32) / 255, 1.2)
lum = real.mean(2)
lat = np.abs(np.linspace(90, -90, H, dtype=np.float32))[:, None] * np.ones((1, W), np.float32)

# seven map colours, so that neighbours differ; gold where one can play, ivory where there is only ice
def wash(c):
    for f in feats:
        b, g, r = hexed('#efa521' if iso(f) in OPEN else '#f1ead8' if iso(f) in ('GL', 'AQ') else TINTS[(f['properties']['MAPCOLOR7'] - 1) % 7])
        c.set_source_rgb(float(r), float(g), float(b)); trace(c, f); c.fill_preserve(); c.set_line_width(1.5); c.stroke()


body = sheet(wash, cairo.FORMAT_RGB24)
border = sheet(lambda c: [(c.set_line_width(4.2), trace(c, f), c.stroke()) for f in feats])
snow = step(lum, .45, .66) * step(lat, 36, 44) * (1 - ice)
green = blur(np.maximum(step((real[..., 1] - real[..., 2]) * 7 + .52 - lum * .5, 0, 1) * (1 - snow), snow * .5), 3) * (1 - ice)
body = body * (1 - .1 * green - .16 * blur(border, 9))[..., None]  # forests a little darker, and the wash gathers along the borders

# the mountains, as light from the north-west leaves them
tall = np.sqrt(np.clip(high, 0, 1))
slope = sum((cv2.Sobel(blur(tall, s), cv2.CV_32F, 1, 0) + cv2.Sobel(blur(tall, s), cv2.CV_32F, 0, 1)) * k for s, k in ((1.6, 2.4), (4.5, 6), (11, 8)))
body *= np.clip(1 + slope * .5, .62, 1.08)[..., None]

# the sea: teal shelves, deeper colour far out, three fine lines along every coast
deep = np.where(land > .5, 0, real[..., 0] * .8 + real[..., 1] * .5)
w = (land <= .5).astype(np.float32)
depth = blur(blur(deep, 2.2) / np.maximum(blur(w, 2.2), .05), 3)
far = cv2.distanceTransform((land < .5).astype(np.uint8), cv2.DIST_L2, 5)
_, isle, size, _ = cv2.connectedComponentsWithStats((land >= .5).astype(np.uint8))  # specks get no rings
ring = cv2.distanceTransform((~((size[isle, 4] > 260) & (isle > 0))).astype(np.uint8), cv2.DIST_L2, 5)
t = np.clip(step(depth, .09, .62) * .7 + np.exp(-ring / 60) * .45, 0, 1)[..., None]
sea = hexed('#12485b') + (hexed('#2b8188') - hexed('#12485b')) * t
for d, k in ((9, .5), (18, .32), (28, .18)):
    sea += (np.clip(1.5 - np.abs(ring - d) / 1.2, 0, 1) * k)[..., None] * (hexed('#e8e3cc') - sea)
sea *= 1 - .3 * blur(cv2.warpAffine(land, np.float32([[1, 0, 4], [0, 1, 5]]), (W, H)), 4)[..., None]

# an inked coast
L = land[..., None]
img = sea * (1 - L) + body * L
body_line = (border * .8)[..., None] * L
img = img * (1 - body_line) + hexed('#17364a') * body_line
rim = np.clip(1.6 - np.abs(cv2.distanceTransform((land >= .5).astype(np.uint8), cv2.DIST_L2, 5) - far) / 1.5, 0, 1)[..., None] * .82
img = img * (1 - rim) + hexed('#17364a') * rim
img = np.clip(img * 255, 0, 255).astype(np.uint8)
cv2.imwrite(f'{OUT}/earth.webp', img, [cv2.IMWRITE_WEBP_QUALITY, 80])
cv2.imwrite(f'{OUT}/earth-small.webp', cv2.resize(img, (W // 2, H // 2), interpolation=cv2.INTER_AREA), [cv2.IMWRITE_WEBP_QUALITY, 84])
for f in ('earth.webp', 'earth-small.webp'): print(f, os.path.getsize(f'{OUT}/{f}') // 1024, 'KB')

# where each name stands: the countries of the app's own list, largest first, and the oceans
world = {c['iso']: c['name'] for c in json.load(open(os.path.join(OUT, '../world.json')))['countries']}
SHORT = {'US': 'United States', 'GB': 'United Kingdom', 'CD': 'DR Congo', 'CG': 'Congo', 'AE': 'UAE', 'CF': 'Central African Rep.', 'BA': 'Bosnia', 'DO': 'Dominican Rep.'}
AT = {'US': (-99, 39.5), 'RU': (96, 62), 'CA': (-107, 57), 'IN': (79, 22), 'CN': (103, 35), 'BR': (-52, -9), 'NO': (9.5, 61.5), 'CL': (-71, -33), 'JP': (138.6, 36.6), 'GB': (-1.8, 53), 'IT': (12.6, 42.7), 'AU': (134, -25), 'FR': (2.5, 46.7)}
rows = []
for f in feats:
    p = f['properties']; k = iso(f)
    if k not in world and k != 'GL': continue
    g = f['geometry']; polys = g['coordinates'] if g['type'] == 'MultiPolygon' else [g['coordinates']]
    big = max((np.array(q[0]) for q in polys), key=lambda a: abs(np.sum(a[:-1, 0] * a[1:, 1] - a[1:, 0] * a[:-1, 1])))
    lon, la = AT.get(k, (p['LABEL_X'], p['LABEL_Y'])); wide = np.ptp(big[:, 0]) * np.cos(np.radians(la))
    rows.append([k, SHORT.get(k, world.get(k, 'Greenland')), round(lon, 1), round(la, 1), round(float(wide), 1), round(float(wide * np.ptp(big[:, 1])), 2)])
rows.sort(key=lambda r: -r[5])
print(len(rows), 'names; missing', set(world) - {r[0] for r in rows})
seas = [['', n, lon, la, 60, 0] for n, lon, la in (('Pacific Ocean', -140, 2), ('Pacific Ocean', 168, 22), ('Atlantic Ocean', -40, 30), ('Atlantic Ocean', -15, -22), ('Indian Ocean', 78, -18), ('Arctic Ocean', 150, 83), ('Southern Ocean', 70, -58), ('Southern Ocean', -110, -60))]
json.dump([r[:5] for r in seas + rows], open(f'{OUT}/names.json', 'w'), separators=(',', ':'), ensure_ascii=False)

# every flag on one sheet, 20 to a row in the order of names.json, for the flags floating over their countries
from playwright.sync_api import sync_playwright
FLAGS = os.path.join(OUT, '../../flags')
with sync_playwright() as p:
    down = -(-len(rows) // 20)
    page = p.chromium.launch().new_page(viewport={'width': 960, 'height': down * 32})
    path = lambda k: f'{FLAGS}/{k}.svg'
    import base64
    cells = ''.join(f'<img src="data:image/svg+xml;base64,{base64.b64encode(open(path(r[0]), "rb").read()).decode()}">' if os.path.exists(path(r[0])) else '<i></i>' for r in rows)
    page.set_content(f'<style>body{{margin:0;display:grid;grid-template-columns:repeat(20,48px);grid-auto-rows:32px}}img,i{{width:48px;height:32px;object-fit:cover;display:block}}</style>{cells}', wait_until='networkidle')
    page.screenshot(path='/tmp/flags.png', omit_background=True)
cv2.imwrite(f'{OUT}/flags.webp', cv2.imread('/tmp/flags.png', cv2.IMREAD_UNCHANGED), [cv2.IMWRITE_WEBP_QUALITY, 82])
print('flags.webp', os.path.getsize(f'{OUT}/flags.webp') // 1024, 'KB')
