"""Paints the picture-book Earth for the globe on Home: every country in one of the stamp inks, wave patterns in the sea,
and small illustrations.
  python3 art/build_earth.py ne_10m_admin_0_countries_ind.geojson earth-topology.png icons.json
Writes public/art/earth/: earth.webp (4096 wide), earth-small.webp (2048), ids.webp and ids-small.webp (which country is
where, one grey per country) and ids.json (the codes, in the order of the greys).
Borders: Natural Earth's India-view file, so India has its official border (github.com/nvkelso/natural-earth-vector).
Mountains: NASA heights, from the npm package three-globe. Illustrations: Microsoft Fluent Emoji (MIT), from the npm
package @iconify-json/fluent-emoji-flat."""
import json, os, sys
import cairocffi as cairo
import cv2
import numpy as np
from playwright.sync_api import sync_playwright

W, H = 4096, 2048
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../public/art/earth')
os.makedirs(OUT, exist_ok=True)
geo, topo, icons = sys.argv[1:4]
OPEN = ['JP', 'IN', 'IT', 'EG', 'BR', 'MX']  # these turn gold in the app
INKS = ['#e2583e', '#2f9f82', '#8a4fa3', '#d9577f', '#5fa646', '#3f7fc4', '#b23a48']
# neighbours never share an ink; these big ones choose first
FIRST = {'RU': 2, 'CA': 1, 'US': 0, 'CN': 3, 'AU': 6, 'KZ': 4, 'AR': 2, 'DZ': 0, 'CD': 4, 'SA': 5, 'MN': 5, 'IR': 6, 'ID': 1, 'PK': 1, 'SE': 3, 'FR': 5, 'ZA': 3, 'SD': 2, 'LY': 1, 'PE': 6, 'CO': 3}
ICE = {'AQ', 'GL', 'SJ'}
# what, longitude, latitude, size in degrees
PICTURES = [
    ('bear', -152, 65.5, 8), ('moose', -119, 56, 8.5), ('polar-bear', -93, 63, 8), ('beaver', -74, 51, 7), ('maple-leaf', -101, 53, 7), ('eagle', -114, 43, 8), ('bison', -99, 41, 8.5), ('cactus', -110, 33.5, 6), ('statue-of-liberty', -80, 38, 7.5), ('seal', -42, 72, 7),
    ('parrot', -73.5, 4.5, 7), ('llama', -75, -10, 7), ('flamingo', -64.5, -17, 6.5), ('horse', -64.5, -34, 8), ('penguin', -69, -49.5, 6.5), ('moai', -109, -27, 6),
    ('volcano', -18.8, 65, 5), ('castle', -2, 53.5, 5), ('ox', -4, 40, 5.5), ('rooster', 2.6, 46.8, 5), ('evergreen-tree', 10.5, 51, 4.6), ('deer', 15.5, 64, 6), ('sunflower', 31.5, 49, 5.4), ('tulip', 34.5, 39, 5),
    ('evergreen-tree', 58, 61, 7), ('bear', 93, 62, 10), ('wolf', 124, 64, 8.5), ('tiger', 134, 50, 6.5),
    ('camel', 3, 28, 8.5), ('palm-tree', 17.5, 27, 7), ('hut', -2, 17.5, 6.5), ('giraffe', 17, 13, 8), ('hippopotamus', 7.5, 9.3, 5.6), ('crocodile', 30, 15.5, 7), ('gorilla', 23, -2, 9), ('lion', 38, 1, 7.5), ('elephant', 34.5, -6.5, 7.5), ('zebra', 17, -21, 7), ('rhinoceros', 25, -21.5, 6.5), ('leopard', 23, -30.5, 6.5), ('monkey', 46.6, -19.5, 6),
    ('camel', 45, 23.5, 8), ('leopard', 54, 32, 6.5), ('horse', 67, 48.5, 9), ('two-hump-camel', 104, 46.5, 8), ('snow-capped-mountain', 88, 33.5, 8), ('panda', 105, 31, 8), ('elephant', 101, 16.5, 6), ('orangutan', 114, 0, 7),
    ('kangaroo', 134, -24, 11), ('koala', 146.5, -32.5, 6.5), ('crocodile', 133, -14.8, 5), ('ewe', 172, -42.5, 5),
    ('penguin', 0, -75, 9), ('seal', 60, -72, 8), ('penguin', 110, -74, 9), ('penguin', -120, -77, 9),
    ('spouting-whale', -33, -30, 13), ('sailboat', -42, 36, 10), ('dolphin', -24, 8, 9), ('turtle', -62, 27, 6.5), ('octopus', -130, -32, 12), ('squid', -160, 44, 10), ('desert-island', -157, 20, 8), ('canoe', -140, -8, 9), ('sailboat', -168, -32, 9), ('spouting-whale', -128, 14, 10),
    ('dolphin', 74, -17, 11), ('sailboat', 63, 8, 7.5), ('spouting-whale', 92, -40, 12), ('turtle', 90, 6, 6), ('tropical-fish', 152, 6, 8), ('blowfish', 148, 22, 7.5), ('shark', 108, -29, 8), ('whale', -20, 74, 7), ('octopus', 20, -45, 10), ('tropical-fish', 170, -17, 6), ('sailboat', 160, 38, 9),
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

# an ink for every country, different from its neighbours'
near = {n: set() for n in range(1, len(lands) + 1)}
for a, b in ((ids[:, :-3], ids[:, 3:]), (ids[:-3], ids[3:])):
    for x, y in np.unique(np.stack([a[a != b], b[a != b]], 1), axis=0):
        if x and y: near[int(x)].add(int(y)); near[int(y)].add(int(x))
size = np.bincount(ids.ravel(), minlength=256)
ink = {codes.index(k) + 1: v for k, v in FIRST.items()}
for n in sorted(near, key=lambda n: -size[n]):
    if n in ink: continue
    used = [ink[m] for m in near[n] if m in ink]
    count = [sum(size[m] ** .5 for m in ink if ink[m] == k) for k in range(len(INKS))]
    ink[n] = min(range(len(INKS)), key=lambda k: (used.count(k), count[k]))

hexed = lambda s: np.array([int(s[i:i + 2], 16) for i in (5, 3, 1)], np.float32)
CREAM = hexed('#fdf0d5')
rng = np.random.default_rng(3)
land = sheet(lambda c: [(trace(c, p), c.fill()) for _, p in lands])
shore = sheet(lambda c: [(c.set_line_width(6.5), trace(c, p), c.stroke()) for _, p in lands])
edge = sheet(lambda c: [(c.set_line_width(2.8), trace(c, p), c.stroke()) for _, p in lands])
unit = lambda a: (a / 255.).astype(np.float32)[..., None]

# land: flat inks, a little lighter towards the middle, with engraved mountains
paint = np.zeros((256, 3), np.float32)
for n, code in enumerate(codes, 1): paint[n] = hexed('#f7ecd6' if code in ICE else '#efb544' if code in OPEN else INKS[ink[n]])
grown = ids.copy()
for _ in range(3): grown = np.where(grown == 0, cv2.dilate(grown, np.ones((3, 3), np.uint8)), grown)
body = paint[grown]
inside = np.zeros((H, W), np.float32)
border = (cv2.morphologyEx(ids, cv2.MORPH_GRADIENT, np.ones((3, 3), np.uint8)) == 0).astype(np.uint8)
inside = np.clip(cv2.distanceTransform(border, cv2.DIST_L2, 5) / 70, 0, 1)[..., None]
body = body * (.9 + .16 * inside) + 10 * inside
high = cv2.GaussianBlur(cv2.resize(cv2.imread(topo, 0), (W, H), interpolation=cv2.INTER_CUBIC).astype(np.float32), (0, 0), 1.6)
slope = cv2.Sobel(high, cv2.CV_32F, 1, 0) + cv2.Sobel(high, cv2.CV_32F, 0, 1)
yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
hatch = .5 + .5 * np.sin((yy - xx * .35) * 2 * np.pi / 6.5)
body *= np.clip(1 + np.clip(slope * .0045, -.2, .12) - (np.clip(-slope - 14, 0, 45) / 45) * hatch * .3, .55, 1.15)[..., None]

# sea: the wave scales of the stamps, in blues that shift from ocean to ocean
s = cairo.ImageSurface(cairo.FORMAT_A8, W, H); c = cairo.Context(s)
r = W / 96
for row in range(-1, int(H / (r * .5)) + 3):
    for col in range(-1, 49):
        x, y = (col * 2 + row % 2) * r, row * r * .5
        c.arc(x, y + r, r, 0, 7); c.set_operator(cairo.OPERATOR_CLEAR); c.fill()
        c.set_operator(cairo.OPERATOR_OVER)
        for k, w in ((.95, 2.6), (.66, 2.1), (.37, 1.8)):
            c.arc(x, y + r, r * k, 0, 7); c.set_line_width(w); c.stroke()
s.flush()
scales = np.frombuffer(bytes(s.get_data()), np.uint8).reshape(H, s.get_stride())[:, :W]
calm = np.clip((np.abs(yy / H - .5) - .36) / .07, 0, 1)[..., None]  # plain near the poles, where the picture is pinched
t = (.5 + .5 * np.sin(xx * 2 * np.pi / W * 2 + 1.1 + np.sin(yy / 330) * .9))[..., None]
t = t * (1 - calm) + .6 * calm
sea = hexed('#1b8fa8') * t + hexed('#1c5fa3') * (1 - t)
sea = sea + (hexed('#a9e4e0') - sea) * unit(scales) * .34 * (1 - calm)
shade = cv2.GaussianBlur(cv2.warpAffine(land, np.float32([[1, 0, 6], [0, 1, 7]]), (W, H)), (0, 0), 7)
sea = sea * (1 - unit(shade) * .5)

L = unit(land)
img = sea * (1 - unit(shore)) + CREAM * unit(shore)
img = img * (1 - L) + body * L
img = img * (1 - unit(edge)) + CREAM * unit(edge)

# the pictures, cut out of cream paper; wider towards the poles, so they look right on the ball
art = json.load(open(icons))
with sync_playwright() as p:
    page = p.chromium.launch().new_page(viewport={'width': 300, 'height': 300})
    cut = {}
    for name in sorted({q[0] for q in PICTURES}):
        i = art['icons'][name]; w = i.get('width', art.get('width', 32))
        page.set_content(f'<style>*{{margin:0}}body{{background:transparent}}svg{{display:block;margin:30px}}</style><svg xmlns="http://www.w3.org/2000/svg" width="240" height="240" viewBox="0 0 {w} {w}">{i["body"]}</svg>')
        a = cv2.imdecode(np.frombuffer(page.screenshot(omit_background=True), np.uint8), cv2.IMREAD_UNCHANGED)
        cut[name] = a
for name, lon, lat, deg in PICTURES:
    a = cut[name]
    h = round(deg * 1.25 / 180 * H); w = round(h / max(.2, np.cos(np.radians(lat))))
    rim = cv2.dilate(a[..., 3], cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (21, 21)))
    pre = np.dstack([a[..., :3].astype(np.float32) * (a[..., 3:] / 255.), a[..., 3]]).astype(np.float32)
    pre, rim = (cv2.resize(m, (w, h), interpolation=cv2.INTER_AREA) for m in (pre, rim))
    rim = (rim / 255.).astype(np.float32)[..., None]; al = pre[..., 3:] / 255.
    x0, y0 = round((lon + 180) / 360 * W - w / 2), round((90 - lat) / 180 * H - h / 2)
    cols, rows = np.arange(x0, x0 + w) % W, np.arange(y0, y0 + h)
    keep = (rows >= 0) & (rows < H); rows = rows[keep]; at = np.ix_(rows, cols)
    img[np.ix_(np.clip(rows + 5, 0, H - 1), (cols + 4) % W)] *= 1 - rim[keep] * .3
    img[at] = img[at] * (1 - rim[keep]) + CREAM * rim[keep]
    img[at] = img[at] * (1 - al[keep]) + pre[keep][..., :3]

grain = cv2.GaussianBlur(rng.normal(0, 1, (H, W)).astype(np.float32), (0, 0), .9)[..., None] * (1 - calm)
img = np.clip(img * (1 + grain * .06), 0, 255).astype(np.uint8)
cv2.imwrite(f'{OUT}/earth.webp', img, [cv2.IMWRITE_WEBP_QUALITY, 74])
cv2.imwrite(f'{OUT}/earth-small.webp', cv2.resize(img, (W // 2, H // 2), interpolation=cv2.INTER_AREA), [cv2.IMWRITE_WEBP_QUALITY, 78])
for f in sorted(os.listdir(OUT)): print(f, os.path.getsize(f'{OUT}/{f}') // 1024, 'KB')
