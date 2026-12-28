"""Paints the globe on Home to match the stamps: ivory land shaded by its mountains and forests, a teal sea with fine lines
along the coasts, and the open countries in stamp gold. The engraver's lines themselves are drawn by the shader in
src/lib/earth.ts, from how dark this picture is, so they stay sharp at any size.
  python3 art/build_globe.py ne_10m_admin_0_countries_ind.geojson earth-topology.png earth-blue-marble.jpg
Writes public/art/earth/: earth.webp (4096 wide) and earth-small.webp (2048). The country map for taps (ids*) comes from build_earth.py.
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


def mask(codes=None):
    s = cairo.ImageSurface(cairo.FORMAT_A8, W, H); c = cairo.Context(s); c.set_fill_rule(cairo.FILL_RULE_EVEN_ODD)
    for f in feats:
        if codes and f['properties']['ISO_A2_EH'] not in codes: continue
        g = f['geometry']
        for poly in g['coordinates'] if g['type'] == 'MultiPolygon' else [g['coordinates']]:
            for ring in poly:
                for k, pt in enumerate(ring): (c.line_to if k else c.move_to)((pt[0] + 180) / 360 * W, (90 - pt[1]) / 180 * H)
                c.close_path()
        c.fill()
    s.flush()
    return np.frombuffer(bytes(s.get_data()), np.uint8).reshape(H, s.get_stride())[:, :W].astype(np.float32) / 255


feats = json.load(open(geo))['features']
OPEN = ['JP', 'IN', 'IT', 'EG', 'BR', 'MX']
land, ice, gold = mask(), blur(mask(['GL', 'AQ']), 2), mask(OPEN)
real = cv2.resize(cv2.imread(marble), (W, H), interpolation=cv2.INTER_AREA).astype(np.float32) / 255
high = blur(cv2.resize(cv2.imread(topo, 0), (W, H), interpolation=cv2.INTER_CUBIC).astype(np.float32) / 255, 1.2)
lum = real.mean(2)
lat = np.abs(np.linspace(90, -90, H, dtype=np.float32))[:, None] * np.ones((1, W), np.float32)

# paper: ivory, a breath of sage where forests are, gold where one can play
snow = step(lum, .45, .66) * step(lat, 36, 44) * (1 - ice)
green = blur(np.maximum(step((real[..., 1] - real[..., 2]) * 7 + .52 - lum * .5, 0, 1) * (1 - snow), snow * .5), 3) * (1 - ice)
body = hexed('#f3dfb6') + (hexed('#b3b98c') - hexed('#f3dfb6')) * (green * .72)[..., None]
g = gold[..., None]
body = body * (1 - g) + hexed('#efa93a') * g

# the mountains, as light from the north-west leaves them
tall = np.sqrt(np.clip(high, 0, 1))
slope = sum((cv2.Sobel(blur(tall, s), cv2.CV_32F, 1, 0) + cv2.Sobel(blur(tall, s), cv2.CV_32F, 0, 1)) * k for s, k in ((1.6, 2.4), (4.5, 6), (11, 8)))
body *= np.clip(1 + slope * .8, .5, 1.08)[..., None]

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
rim = np.clip(1.6 - np.abs(cv2.distanceTransform((land >= .5).astype(np.uint8), cv2.DIST_L2, 5) - far) / 1.5, 0, 1)[..., None] * .82
img = img * (1 - rim) + hexed('#17364a') * rim
img = np.clip(img * 255, 0, 255).astype(np.uint8)
cv2.imwrite(f'{OUT}/earth.webp', img, [cv2.IMWRITE_WEBP_QUALITY, 80])
cv2.imwrite(f'{OUT}/earth-small.webp', cv2.resize(img, (W // 2, H // 2), interpolation=cv2.INTER_AREA), [cv2.IMWRITE_WEBP_QUALITY, 84])
for f in ('earth.webp', 'earth-small.webp'): print(f, os.path.getsize(f'{OUT}/{f}') // 1024, 'KB')
