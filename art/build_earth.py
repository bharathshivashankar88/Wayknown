"""The first globe. Only its ids* files are still used; the painting now comes from build_atlas.py, so run that one after this.
Paints the Earth for the globe on Home, in the look of the owner's Japan map stamp: its own sea, waves, boats, whale and
compass, green and ochre land with raised mountains, and coasts of raised gold.
  python3 art/build_earth.py ne_10m_admin_0_countries_ind.geojson earth-topology.png earth-blue-marble.jpg japan-map-stamp.png
Writes public/art/earth/: earth.webp (4096 wide), earth-small.webp (2048), ids.webp and ids-small.webp (which country is
where, one grey per country) and ids.json (the codes, in the order of the greys).
Borders: Natural Earth's India-view file, so India has its official border (github.com/nvkelso/natural-earth-vector).
Mountains and climate: NASA, from the npm package three-globe. The stamp (1024 by 1536) is the owner's painting."""
import json, os, sys
import cairocffi as cairo
import cv2
import numpy as np

W, H = 4096, 2048
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../public/art/earth')
os.makedirs(OUT, exist_ok=True)
geo, topo, marble, stamp = sys.argv[1:5]
OPEN = ['JP', 'IN', 'IT', 'EG', 'BR', 'MX']  # these are covered in gold leaf
DEG = W / 360
# pieces of the stamp's sea: box on the stamp, longitude and latitude on the globe, size, mirrored or not
BOAT1, BOAT2, BOAT3, BOAT4, BOAT5 = (338, 438, 408, 502), (205, 484, 285, 556), (860, 616, 946, 692), (862, 908, 958, 980), (462, 938, 558, 1012)
WHALE, COMPASS, SHOAL, TURTLE = (638, 986, 876, 1148), (768, 1126, 924, 1290), (495, 1080, 612, 1126), (250, 1266, 324, 1318)
CREST1, CREST2, CREST3, CREST4, SWIRL1, SWIRL2, SWIRL3 = (62, 582, 224, 702), (392, 334, 590, 432), (570, 862, 700, 936), (494, 1160, 622, 1230), (872, 1036, 964, 1124), (598, 1252, 766, 1350), (800, 838, 966, 908)
SEA_ART = [
    (WHALE, -36, -26, .82, 0), (WHALE, 86, -34, .8, 1), (WHALE, -140, 30, .85, 0), (WHALE, 172, -52, .8, 0),
    (COMPASS, -125, -28, 1.15, 0), (COMPASS, 72, -14, .8, 0), (COMPASS, -33, 33, .85, 0),
    (BOAT5, 63, 9, .95, 0), (BOAT4, -45, 20, 1, 0), (BOAT5, -28, 46, .9, 1), (BOAT3, -15, -10, 1, 0), (BOAT4, -160, 5, 1.05, 1), (BOAT2, 156, 28, 1, 0), (BOAT1, 91, 7, .8, 0), (BOAT5, -100, 5, 1, 0), (BOAT3, 100, -20, 1, 1), (BOAT4, 5, -40, 1, 0), (BOAT1, 154, -36, .9, 0), (BOAT2, -165, 45, 1, 0), (BOAT5, -82, -40, .95, 1),
    (CREST1, -60, 40, .8, 0), (CREST1, 80, -48, .95, 0), (CREST2, -20, 18, .85, 0), (CREST2, 60, -30, .9, 0), (CREST1, -150, -8, 1, 1), (CREST2, 150, 12, .85, 0), (CREST3, -110, 20, 1, 0), (CREST3, 88, -8, .9, 0), (CREST4, -15, -48, 1, 0), (CREST4, -165, -45, 1, 1), (CREST1, 170, 40, .9, 1), (CREST2, -135, 48, .9, 0), (CREST4, 115, -42, 1, 0), (CREST3, 3, -20, .9, 1),
    (SWIRL1, -48, 4, .9, 0), (SWIRL2, -95, -48, 1, 0), (SWIRL3, -155, 18, .9, 0), (SWIRL2, 35, -47, .9, 1), (SWIRL1, 165, 5, .9, 1), (SWIRL3, -178, -28, .8, 0), (SWIRL2, -40, -52, .9, 0),
    (SHOAL, 57, -8, .9, 0), (SHOAL, -150, -20, 1, 0), (SHOAL, -22, 2, .9, 1), (TURTLE, -152, 22, .8, 0), (TURTLE, 78, 2, .7, 1), (TURTLE, -98, -10, .8, 0), (SHOAL, 135, 5, .8, 0),
]
lands = []
for f in json.load(open(geo))['features']:
    p, g = f['properties'], f['geometry']
    code = p.get('ISO_A2_EH') or p['ISO_A2']
    polys = g['coordinates'] if g['type'] == 'MultiPolygon' else [g['coordinates']]
    lands.append((code if code and code != '-99' else p['ADM0_A3'], polys))
lands.sort(key=lambda l: l[0] == 'IN')  # India last, on top


def trace(c, polys):
    for poly in polys:
        for ring in poly:
            for k, pt in enumerate(ring):
                (c.line_to if k else c.move_to)((pt[0] + 180) / 360 * W, (90 - pt[1]) / 180 * H)
            c.close_path()


def sheet(draw, smooth=True):
    s = cairo.ImageSurface(cairo.FORMAT_A8, W, H); c = cairo.Context(s)
    c.set_fill_rule(cairo.FILL_RULE_EVEN_ODD); c.set_line_join(cairo.LINE_JOIN_ROUND)
    if not smooth: c.set_antialias(cairo.ANTIALIAS_NONE)
    draw(c); s.flush()
    return np.frombuffer(bytes(s.get_data()), np.uint8).reshape(H, s.get_stride())[:, :W].copy()


ids = np.zeros((H, W), np.uint8)  # which country is where
if len(lands) > 255: raise SystemExit('too many countries for one grey each')
for n, (_, polys) in enumerate(lands, 1):
    ids[sheet(lambda c: (trace(c, polys), c.fill()), False) > 127] = n
cv2.imwrite(f'{OUT}/ids.webp', cv2.merge([ids] * 3), [cv2.IMWRITE_WEBP_QUALITY, 101])
cv2.imwrite(f'{OUT}/ids-small.webp', cv2.merge([ids[1::2, 1::2]] * 3), [cv2.IMWRITE_WEBP_QUALITY, 101])
codes = [l[0] for l in lands]
json.dump(codes, open(f'{OUT}/ids.json', 'w'), separators=(',', ':'))


hexed = lambda s: np.array([int(s[i:i + 2], 16) for i in (5, 3, 1)], np.float32)
rng = np.random.default_rng(5)
unit = lambda a: (a / 255.).astype(np.float32)[..., None]
yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
land = sheet(lambda c: [(trace(c, p), c.fill()) for _, p in lands])
edge = sheet(lambda c: [(c.set_line_width(2.2), trace(c, p), c.stroke()) for _, p in lands])

# the sea, woven from plain pieces of the stamp's own water
card = cv2.imread(stamp)
f = card.astype(np.float32)
plain = ((f[..., 2] < 95) & (f[..., 1] > 85) & (f[..., 1] < 190) & (f[..., 0] > 75)).astype(np.uint8)
plain[:80] = plain[1445:] = 0; plain[:, :64] = plain[:, 958:] = 0
B, O = 72, 22
from_here = lambda m: cv2.boxFilter(m.astype(np.float32), -1, (B, B), anchor=(0, 0), normalize=False, borderType=cv2.BORDER_CONSTANT)
whole = (from_here(f[..., 2] > 122) <= 6) & (from_here(cv2.morphologyEx(plain, cv2.MORPH_CLOSE, np.ones((5, 5))) == 0) == 0)
ys, xs = np.where(whole[:-B, :-B]); print('pieces of plain sea', len(ys))
level = cv2.GaussianBlur(f, (0, 0), 40)
even = f - level + hexed('#1b8d8c')
step = B - O
sea = np.zeros((H + B, W + B, 3), np.float32)
ramp = np.minimum(np.arange(B) + 1, O + 1) / (O + 1.)
for y in range(0, H, step):
    for x in range(0, W, step):
        pick = rng.integers(0, len(ys), 28); best = None
        for k in pick:
            q = even[ys[k]:ys[k] + B, xs[k]:xs[k] + B]
            e = (np.abs(sea[y:y + B, x:x + O] - q[:, :O]).mean() if x else 0) + (np.abs(sea[y:y + O, x:x + B] - q[:O]).mean() if y else 0)
            if best is None or e < best[0]: best = (e, q)
        m = (ramp[None] if x else np.ones((1, B))) * (ramp[:, None] if y else np.ones((B, 1)))
        m = m[..., None].astype(np.float32)
        sea[y:y + B, x:x + B] = sea[y:y + B, x:x + B] * (1 - m) + best[1] * m
sea = sea[:H, :W].copy()
fade = np.linspace(0, 1, 60)[None, :, None].astype(np.float32); left = sea[:, :60].copy()
sea[:, -60:] = sea[:, -60:] * (1 - fade) + left[:, ::-1] * fade

# the boats, waves, whales and compasses, laid into water of the same painting
for (x0, y0, x1, y1), lon, lat, size, flip in SEA_ART:
    q = even[y0:y1, x0:x1].copy(); h, w = q.shape[:2]
    away = np.abs(q - hexed('#1b8d8c')).max(2)
    m = cv2.dilate((away > 42).astype(np.uint8) * 255, np.ones((5, 5))); m = cv2.GaussianBlur(m, (0, 0), 2.2)
    box = np.zeros((h, w), np.float32); box[8:-8, 8:-8] = 1; m = np.clip(m / 200., 0, 1) * cv2.GaussianBlur(box, (0, 0), 4)
    if flip: q, m = q[:, ::-1], m[:, ::-1]
    hh = round(h * size); ww = round(w * size / np.cos(np.radians(lat)))
    q, m = cv2.resize(q, (ww, hh), interpolation=cv2.INTER_AREA), cv2.resize(m.copy(), (ww, hh))[..., None]
    X, Y = np.arange(round((lon + 180) * DEG - ww / 2), round((lon + 180) * DEG - ww / 2) + ww) % W, np.arange(round((90 - lat) * DEG - hh / 2), round((90 - lat) * DEG - hh / 2) + hh)
    at = np.ix_(Y, X); sea[at] = sea[at] * (1 - m) + q * m
far = cv2.distanceTransform((land < 128).astype(np.uint8), cv2.DIST_L2, 5)
sea *= (1.1 - .3 * np.clip(far / 420, 0, 1) ** .7)[..., None] * np.array([.98, 1, 1], np.float32)
calm = np.clip((np.abs(yy / H - .5) - .385) / .06, 0, 1)[..., None]  # plain near the poles, where the picture is pinched
sea = sea * (1 - calm) + hexed('#1a7f86') * calm
shade = cv2.GaussianBlur(cv2.warpAffine(land, np.float32([[1, 0, 6], [0, 1, 8]]), (W, H)), (0, 0), 6)
sea *= 1 - unit(shade) * .55

# land: forests, plains, deserts and snow where they really are, in the stamp's greens and ochres
real = cv2.GaussianBlur(cv2.resize(cv2.imread(marble), (W, H), interpolation=cv2.INTER_AREA), (0, 0), 4).astype(np.float32) / 255
lum = real.mean(2, keepdims=True)
green = np.clip((real[..., 1:2] - real[..., 2:3]) * 11 + .66, 0, 1)
snow = np.clip((lum - .66) * 5, 0, 1)
tone = np.clip(1 + (real / np.maximum(lum, .05) - np.array([.62, .98, 1.4], np.float32)) * np.array([.25, .12, .55], np.float32), .8, 1.2)  # red earth, pale sand
body = hexed('#e4b672') * tone * np.clip(.68 + lum * .72, 0, 1.12) * (1 - green) + (hexed('#5c8a3c') * np.clip(.8 + lum * .9, 0, 1.25)) * green
body = body * (1 - snow) + hexed('#f7f1e3') * snow
high = cv2.GaussianBlur(cv2.resize(cv2.imread(topo, 0), (W, H), interpolation=cv2.INTER_CUBIC).astype(np.float32), (0, 0), 1.5)
slope = cv2.Sobel(high, cv2.CV_32F, 1, 0) + cv2.Sobel(high, cv2.CV_32F, 0, 1)
leaf = np.zeros((H, W), np.float32)
for n, code in enumerate(codes, 1):
    if code in OPEN: leaf[ids == n] = 1
# tree tops, thick in the forests and thin on the plains
wood = green[..., 0] * (1 - snow[..., 0]) * (land > 200) * (1 - leaf)
trees = np.zeros((H, W, 3), np.float32); has = np.zeros((H, W), np.uint8)
ty, tx = rng.integers(60, H - 60, 260000), rng.integers(0, W, 260000)
ok = rng.random(260000) < np.clip(wood[ty, tx] * 1.25 - .42, 0, 1) ** 1.4; order = np.argsort(ty[ok]); ty, tx = ty[ok][order], tx[ok][order]
inks = [hexed(c) for c in ('#2f5a2b', '#3f7034', '#53863a', '#6d9a3f', '#37653a')]
for x, y in zip(tx.tolist(), ty.tolist()):
    c = inks[rng.integers(5)]; r = 3 + int(rng.random() * 2.4)
    cv2.circle(trees, (x, y), r, (c * .62).tolist(), -1); cv2.circle(trees, (x - 1, y - 1), r - 1, c.tolist(), -1); cv2.circle(trees, (x - 1, y - 2), 1, (c * 1.45 + 18).tolist(), -1)
    cv2.circle(has, (x, y), r, 255, -1)
print('trees', len(tx)); t = unit(cv2.GaussianBlur(has, (0, 0), .6)); body = body * (1 - t) + cv2.GaussianBlur(trees, (0, 0), .5) * t
gold = hexed('#f3aa22') * (1 + .07 * cv2.GaussianBlur(rng.normal(0, 1, (H, W)).astype(np.float32), (0, 0), 5)[..., None] * 5)
g = cv2.GaussianBlur(leaf, (0, 0), .8)[..., None]
body = body * (1 - g) + gold * g
body *= np.clip(1 + slope * .0085, .5, 1.32)[..., None]

L = unit(land)
img = sea * (1 - L) + body * L
img = img * (1 - unit(edge) * .75) + hexed('#8a6426') * unit(edge) * .75

# the coast: a raised gold rim, lit from the north-west
near = cv2.GaussianBlur(cv2.distanceTransform((land > 127).astype(np.uint8), cv2.DIST_L2, 5) - far, (0, 0), 1.2)
ridge = np.clip(1 - np.abs(near) / 4.6, 0, 1); bump = np.sqrt(np.clip(1 - (1 - ridge) ** 2, 0, 1))
lit = np.clip(.52 + (cv2.Sobel(bump, cv2.CV_32F, 1, 0) + cv2.Sobel(bump, cv2.CV_32F, 0, 1)) * .3, 0, 1)[..., None]
rim = hexed('#96610a') * (1 - lit) + hexed('#ffe27c') * lit
a = np.clip(ridge * 2.4, 0, 1)[..., None]
img = img * (1 - a) + rim * a
grain = cv2.GaussianBlur(rng.normal(0, 1, (H, W)).astype(np.float32), (0, 0), .9)[..., None] * (1 - calm)
img = np.clip(img * (1 + grain * .05), 0, 255).astype(np.uint8)
cv2.imwrite(f'{OUT}/earth.webp', img, [cv2.IMWRITE_WEBP_QUALITY, 72])
cv2.imwrite(f'{OUT}/earth-small.webp', cv2.resize(img, (W // 2, H // 2), interpolation=cv2.INTER_AREA), [cv2.IMWRITE_WEBP_QUALITY, 74])
for f in sorted(os.listdir(OUT)): print(f, os.path.getsize(f'{OUT}/{f}') // 1024, 'KB')
