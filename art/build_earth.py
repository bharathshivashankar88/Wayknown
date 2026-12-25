"""Paints the Earth for the globe on Home, in the look of the stamps.
  python3 art/build_earth.py ne_10m_admin_0_countries_ind.geojson earth-topology.png earth-blue-marble.jpg
Writes public/art/earth/: earth.webp (4096 wide), earth-small.webp (2048), ids.webp and ids-small.webp (which country is where, one grey
per country) and ids.json (the codes, in the order of the greys). Borders: Natural Earth's India-view file, so India has its
official border (github.com/nvkelso/natural-earth-vector). Heights and colours: NASA, from the npm package three-globe."""
import json, os, sys
import cairocffi as cairo
import cv2
import numpy as np

W, H = 4096, 2048
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../public/art/earth')
os.makedirs(OUT, exist_ok=True)
geo, topo, marble = sys.argv[1:4]
lands = []
for f in json.load(open(geo))['features']:
    p, g = f['properties'], f['geometry']
    code = p.get('ISO_A2_EH') or p['ISO_A2']
    polys = g['coordinates'] if g['type'] == 'MultiPolygon' else [g['coordinates']]
    lands.append((code if code and code != '-99' else p['ADM0_A3'], polys))
lands.sort(key=lambda l: l[0] == 'IN')  # India last, on top


def trace(c, polys, w, h):
    for poly in polys:
        for ring in poly:
            for k, pt in enumerate(ring):
                (c.line_to if k else c.move_to)((pt[0] + 180) / 360 * w, (90 - pt[1]) / 180 * h)
            c.close_path()


def sheet(w, h, draw, smooth=True):
    s = cairo.ImageSurface(cairo.FORMAT_A8, w, h); c = cairo.Context(s)
    c.set_fill_rule(cairo.FILL_RULE_EVEN_ODD)
    if not smooth: c.set_antialias(cairo.ANTIALIAS_NONE)
    draw(c); s.flush()
    return np.frombuffer(bytes(s.get_data()), np.uint8).reshape(h, s.get_stride())[:, :w].copy()


# which country is where
ids = np.zeros((H, W), np.uint8)
for n, (_, polys) in enumerate(lands, 1):
    if n > 255: raise SystemExit('too many countries for one grey each')
    m = sheet(W, H, lambda c: (trace(c, polys, W, H), c.fill()), False)
    ids[m > 127] = n
cv2.imwrite(f'{OUT}/ids.webp', cv2.merge([ids] * 3), [cv2.IMWRITE_WEBP_QUALITY, 101])
cv2.imwrite(f'{OUT}/ids-small.webp', cv2.merge([ids[1::2, 1::2]] * 3), [cv2.IMWRITE_WEBP_QUALITY, 101])
json.dump([l[0] for l in lands], open(f'{OUT}/ids.json', 'w'), separators=(',', ':'))

land = sheet(W, H, lambda c: [(trace(c, p, W, H), c.fill()) for _, p in lands])
edge = sheet(W, H, lambda c: [(c.set_line_width(1.5), c.set_line_join(cairo.LINE_JOIN_ROUND), trace(c, p, W, H), c.stroke()) for _, p in lands])
L = (land / 255.).astype(np.float32)[..., None]
hexed = lambda s: np.array([int(s[i:i + 2], 16) for i in (5, 3, 1)], np.float32)
rng = np.random.default_rng(3)

# land: the real colours, warmed towards printed inks, with mountains lit from the north-west
real = cv2.resize(cv2.imread(marble), (W, H), interpolation=cv2.INTER_AREA)
real = cv2.GaussianBlur(real, (0, 0), 2.2).astype(np.float32) / 255
lum = real.mean(2, keepdims=True)
green = np.clip((real[..., 1:2] - real[..., 2:3]) * 9 + .5, 0, 1)  # forests against deserts
snow = np.clip((lum - .62) * 5, 0, 1)
dry = hexed('#e8bd78') * np.clip(.72 + lum * .62, 0, 1.12)
wet = hexed('#7f9c58') * np.clip(.74 + lum * 1.1, 0, 1.2)
body = dry * (1 - green) + wet * green
body = body * (1 - snow) + hexed('#fbf4e6') * snow
high = cv2.GaussianBlur(cv2.resize(cv2.imread(topo, 0), (W, H), interpolation=cv2.INTER_CUBIC).astype(np.float32), (0, 0), 1.3)
gx, gy = cv2.Sobel(high, cv2.CV_32F, 1, 0), cv2.Sobel(high, cv2.CV_32F, 0, 1)
relief = np.clip(1 + (gx + gy) * .0085, .55, 1.32)[..., None]
body = body * relief

# sea: deeper away from the coast, with the shore lines of old maps and engraved waves
far = cv2.distanceTransform((land < 128).astype(np.uint8), cv2.DIST_L2, 5)
n, part, size, _ = cv2.connectedComponentsWithStats((land > 127).astype(np.uint8))
main = np.isin(part, np.flatnonzero(size[:, 4] > 500)[1:])  # tiny islands get shore lines, but no pale sea around them
deep = np.clip(cv2.distanceTransform((~main).astype(np.uint8), cv2.DIST_L2, 5) / 260, 0, 1)[..., None] ** .6
sea = hexed('#4fb0b4') * (1 - deep) + hexed('#12607f') * deep
yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
wob = cv2.resize(rng.random((16, 32)).astype(np.float32), (W, H), interpolation=cv2.INTER_CUBIC)
waves = np.clip(np.sin(yy * 2 * np.pi / 9 + np.sin(xx / 47 + wob * 9) * 1.5 + wob * 26) - .55, 0, 1) * np.clip(far / 60 - .5, 0, 1)
calm = np.clip((np.abs(yy / H - .5) - .4) / .05, 0, 1)[..., None]  # plain water near the poles, where the picture is pinched
sea = sea * (1 - calm) + hexed('#2b8199') * calm
sea = sea + (1 - calm) * waves[..., None] * np.array([26, 24, 16], np.float32) * .8
for d, a in ((8, .5), (17, .33), (28, .2)):
    sea += (np.clip(1.3 - np.abs(far - d), 0, 1) * a * 70)[..., None]

img = sea * (1 - L) + body * L
ink = (edge / 255.).astype(np.float32)[..., None]
img = img * (1 - ink * .62) + hexed('#5a3a1c') * ink * .62
grain = cv2.GaussianBlur(rng.normal(0, 1, (H, W)).astype(np.float32), (0, 0), .8)[..., None] * (1 - calm)
img = np.clip(img * (1 + grain * .055), 0, 255).astype(np.uint8)
img[:, 0] = img[:, -1]
cv2.imwrite(f'{OUT}/earth.webp', img, [cv2.IMWRITE_WEBP_QUALITY, 80])
cv2.imwrite(f'{OUT}/earth-small.webp', cv2.resize(img, (2048, 1024), interpolation=cv2.INTER_AREA), [cv2.IMWRITE_WEBP_QUALITY, 82])
for f in sorted(os.listdir(OUT)): print(f, os.path.getsize(f'{OUT}/{f}') // 1024, 'KB')
print(len(lands), 'countries')
