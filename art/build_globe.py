"""Paints the globe on Home like a sculpted relief globe: real land colours, raised mountains, the sea floor under teal water.
No names and no border lines.
  python3 art/build_globe.py ne_10m_admin_0_countries_ind.geojson earth-topology.png earth-blue-marble.jpg
Writes public/art/earth/: earth.webp (4096 wide) and earth-small.webp (2048). The country map for taps (ids*) comes from build_earth.py.
Colours, sea floor and heights: NASA, from the npm package three-globe. Coasts: Natural Earth."""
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
land, ice = mask(), blur(mask(['GL', 'AQ']), 2)
real = cv2.resize(cv2.imread(marble), (W, H), interpolation=cv2.INTER_AREA).astype(np.float32) / 255
high = blur(cv2.resize(cv2.imread(topo, 0), (W, H), interpolation=cv2.INTER_CUBIC).astype(np.float32) / 255, 1.2)
lum = real.mean(2)
lat = np.abs(np.linspace(90, -90, H, dtype=np.float32))[:, None] * np.ones((1, W), np.float32)

# land: sand, grass and forest where they really are, lighter than from space. Winter snow in the north gives way to its forests
snow = step(lum, .45, .66) * step(lat, 36, 44) * (1 - ice)
peaks = step(high, .42, .62) * step(lum, .5, .7)
green = step((real[..., 1] - real[..., 2]) * 7 + .52 - lum * .5, 0, 1)
green = np.maximum(green * (1 - snow), snow * (.78 - .4 * step(lat, 64, 74)))
green = blur(green, 1.4)[..., None]
arid = real / np.maximum(lum, .06)[..., None]
sand = hexed('#d3b080') * np.clip(1 + (arid - np.array([.62, .98, 1.4], np.float32)) * np.array([.3, .15, .45], np.float32), .82, 1.2)
wood = hexed('#5c7048') + (hexed('#8d9462') - hexed('#5c7048')) * step(lum, .1, .34)[..., None]
body = sand * (1 - green) + wood * green
grain = np.where(snow > .3, 0, lum - blur(lum, 9)) * (1 - ice)  # what the land itself looks like from above
body = body * np.clip(1 + grain * 2.1, .7, 1.3)[..., None]
white = np.clip(np.maximum(ice, peaks * .8), 0, 1)[..., None]
body = body * (1 - white) + hexed('#eeeae0') * white

# relief: light from the north-west on the heights, large shapes first and then the ridges
rng = np.random.default_rng(7)
tall = np.sqrt(np.clip(high, 0, 1))
rough = sum(blur(rng.normal(0, 1, (H, W)).astype(np.float32), s) * s * k for s, k in ((2.2, .5), (5, .5)))  # hammered metal, only in the hills
tall = tall + rough * .012 * step(high, .04, .3)
slope = sum((cv2.Sobel(blur(tall, s), cv2.CV_32F, 1, 0) + cv2.Sobel(blur(tall, s), cv2.CV_32F, 0, 1)) * k for s, k in ((1.2, 2.6), (4, 5.5), (11, 9)))
body *= np.clip(1 + slope * .68, .58, 1.3)[..., None]

# the sea: the real floor, from light teal shelves to deep blue
deep = np.where(land > .5, 0, real[..., 0] * .8 + real[..., 1] * .5)
w = (land <= .5).astype(np.float32)
depth = blur(deep, 2.2) / np.maximum(blur(w, 2.2), .05)
near = np.exp(-cv2.distanceTransform((land < .5).astype(np.uint8), cv2.DIST_L2, 5) / 34)
t = np.clip(step(depth, .09, .62) * .85 + near * .3, 0, 1)[..., None]
sea = np.where(t < .45, hexed('#0f4568') + (hexed('#19708c') - hexed('#0f4568')) * (t / .45), hexed('#19708c') + (hexed('#58a5a0') - hexed('#19708c')) * ((t - .45) / .55))
floor = blur(depth, 1.5); fs = (cv2.Sobel(floor, cv2.CV_32F, 1, 0) + cv2.Sobel(floor, cv2.CV_32F, 0, 1))
sea = sea * np.clip(1 + fs * .5, .86, 1.12)[..., None]
sea = sea * (1 - .3 * blur(cv2.warpAffine(land, np.float32([[1, 0, 4], [0, 1, 5]]), (W, H)), 4)[..., None])

# lakes are water too; and the coast stands a little above it
lake = blur(((land > .9) & (lum < .1) & (real[..., 0] >= real[..., 2] * .95) & (lat < 66)).astype(np.float32), 1)
lake = step(cv2.morphologyEx(lake, cv2.MORPH_OPEN, np.ones((5, 5))), .4, .8)[..., None]
body = body * (1 - lake) + hexed('#2b7f90') * lake
lip = blur(land, 1.6); lit = cv2.Sobel(lip, cv2.CV_32F, 1, 0) + cv2.Sobel(lip, cv2.CV_32F, 0, 1)
body *= np.clip(1 + lit * .26, .66, 1.28)[..., None]
L = land[..., None]
img = np.clip((sea * (1 - L) + body * L) * 255, 0, 255).astype(np.uint8)
cv2.imwrite(f'{OUT}/earth.webp', img, [cv2.IMWRITE_WEBP_QUALITY, 78])
cv2.imwrite(f'{OUT}/earth-small.webp', cv2.resize(img, (W // 2, H // 2), interpolation=cv2.INTER_AREA), [cv2.IMWRITE_WEBP_QUALITY, 82])
for f in ('earth.webp', 'earth-small.webp'): print(f, os.path.getsize(f'{OUT}/{f}') // 1024, 'KB')
