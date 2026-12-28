"""Paints the globe on Home as a library atlas: calm map colours, crisp borders, engraved names, a deep sea with its grid.
  python3 art/build_atlas.py ne_10m_admin_0_countries_ind.geojson earth-topology.png
Writes public/art/earth/: earth.webp (4096 wide) and earth-small.webp (2048). The country map for taps (ids*) comes from build_earth.py.
Borders: Natural Earth's India-view file, so India has its official border. Relief: NASA, from the npm package three-globe."""
import json, os, sys
import cairocffi as cairo
import cv2
import numpy as np

W, H = 4096, 2048
HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '../public/art/earth')
geo, topo = sys.argv[1:3]
OPEN = ['JP', 'IN', 'IT', 'EG', 'BR', 'MX']  # gold
TINTS = ['#e3c79b', '#d3a583', '#b9c49a', '#eadbb4', '#a5b9a4', '#d9b7a0', '#c9b98d']
ICE, GOLD, INK, SEA, DEEP = '#f4efe2', '#e9ab3a', '#4a3520', '#2a7480', '#164a5e'
hexed = lambda s: np.array([int(s[i:i + 2], 16) for i in (5, 3, 1)], np.float32)
unit = lambda a: (a / 255.).astype(np.float32)[..., None]
lands = []
for f in json.load(open(geo))['features']:
    p, g = f['properties'], f['geometry']
    code = p.get('ISO_A2_EH') or p['ISO_A2']
    lands.append((code if code and code != '-99' else p['ADM0_A3'], g['coordinates'] if g['type'] == 'MultiPolygon' else [g['coordinates']], p))
lands.sort(key=lambda l: l[0] == 'IN')  # India last, on top


def trace(c, polys):
    for poly in polys:
        for ring in poly:
            for k, pt in enumerate(ring):
                (c.line_to if k else c.move_to)((pt[0] + 180) / 360 * W, (90 - pt[1]) / 180 * H)
            c.close_path()


def sheet(draw):
    s = cairo.ImageSurface(cairo.FORMAT_A8, W, H); c = cairo.Context(s)
    c.set_fill_rule(cairo.FILL_RULE_EVEN_ODD); c.set_line_join(cairo.LINE_JOIN_ROUND)
    draw(c); s.flush()
    return np.frombuffer(bytes(s.get_data()), np.uint8).reshape(H, s.get_stride())[:, :W].copy()


land = sheet(lambda c: [(trace(c, p), c.fill()) for _, p, _ in lands])
edge = sheet(lambda c: [(c.set_line_width(2.4), trace(c, p), c.stroke()) for _, p, _ in lands])

# the colours, a little darker along each border, as a printer's wash gathers there
s = cairo.ImageSurface(cairo.FORMAT_RGB24, W, H); c = cairo.Context(s); c.set_fill_rule(cairo.FILL_RULE_EVEN_ODD)
for code, polys, p in lands:
    t = ICE if code in ('AQ', 'GL') else GOLD if code in OPEN else TINTS[(p['MAPCOLOR7'] - 1) % 7]
    b, g, r = hexed(t) / 255; c.set_source_rgb(r, g, b); trace(c, polys); c.fill_preserve(); c.set_line_width(1.5); c.stroke()
s.flush()
body = np.frombuffer(bytes(s.get_data()), np.uint8).reshape(H, W, 4)[..., :3].astype(np.float32)
wash = cv2.GaussianBlur(edge, (0, 0), 9)
body *= 1 - unit(wash) * .5
high = cv2.GaussianBlur(cv2.resize(cv2.imread(topo, 0), (W, H), interpolation=cv2.INTER_CUBIC).astype(np.float32), (0, 0), 1.6)
slope = cv2.Sobel(high, cv2.CV_32F, 1, 0) + cv2.Sobel(high, cv2.CV_32F, 0, 1)
body *= np.clip(1 + slope * .002, .84, 1.08)[..., None]

# the sea: light over the shelf, deep far out, three fine lines along every coast, and the grid of the map
far = cv2.distanceTransform((land < 128).astype(np.uint8), cv2.DIST_L2, 5)
k = (np.clip(far / 330, 0, 1) ** .55)[..., None]
sea = hexed(SEA) * (1 - k) + hexed(DEEP) * k
for d, a in ((9, .5), (17, .32), (26, .18)):
    sea += (np.clip(1.1 - np.abs(far - d) / 1.1, 0, 1) * a)[..., None] * (hexed('#d8ecea') - sea)
grid = sheet(lambda c: ([(c.set_line_width(1.4 / max(.12, 1)), c.move_to(x / 360 * W, H * .06), c.line_to(x / 360 * W, H * .94), c.stroke()) for x in range(0, 361, 15)],
                        [(c.set_line_width(1.4), c.move_to(0, y / 180 * H), c.line_to(W, y / 180 * H), c.stroke()) for y in range(15, 180, 15)]))
sea = sea * (1 - unit(grid) * .2) + hexed('#cfe6e2') * unit(grid) * .2
cast = cv2.GaussianBlur(cv2.warpAffine(land, np.float32([[1, 0, 4], [0, 1, 5]]), (W, H)), (0, 0), 4)
sea *= 1 - unit(cast) * .38

L = unit(land)
img = sea * (1 - L) + body * L
e = unit(edge) * .72
img = img * (1 - e) + hexed('#6d5334') * e


# names, wide enough towards the poles to look right on the ball
def words(items, colour, alpha, halo=None):
    global img
    def draw(c, stroke):
        for text, lon, lat, size, gap, italic in items:
            c.select_font_face('Source Serif 4', cairo.FONT_SLANT_ITALIC if italic else cairo.FONT_SLANT_NORMAL, cairo.FONT_WEIGHT_BOLD); c.set_font_size(size)
            lines = text.split('\n'); st = 1 / max(.3, np.cos(np.radians(lat)))
            for i, line in enumerate(lines):
                wide = sum(c.text_extents(ch)[4] + gap for ch in line) - gap
                c.save(); c.translate((lon + 180) / 360 * W, (90 - lat) / 180 * H + (i - (len(lines) - 1) / 2) * size * 1.02 + size * .33); c.scale(st, 1); x = -wide / 2
                for ch in line:
                    c.move_to(x, 0); c.text_path(ch); x += c.text_extents(ch)[4] + gap
                if stroke: c.set_line_width(stroke); c.stroke()
                else: c.fill()
                c.restore()
    if halo:
        m = unit(cv2.GaussianBlur(sheet(lambda c: draw(c, 7)), (0, 0), 2)) * halo[1]; img = img * (1 - m) + hexed(halo[0]) * m
    m = unit(sheet(lambda c: draw(c, 0))) * alpha; img = img * (1 - m) + hexed(colour) * m


def fits(p, polys):
    """The largest type that stays inside the country, from the width of its biggest piece"""
    big = max((np.array(q[0]) for q in polys), key=lambda a: abs(np.sum(a[:-1, 0] * a[1:, 1] - a[1:, 0] * a[:-1, 1])))
    lon, lat = p['LABEL_X'], p['LABEL_Y']
    row = big[np.abs(big[:, 1] - lat) < 2.2]
    return (np.ptp(row[:, 0]) if len(row) > 3 else np.ptp(big[:, 0]) * .6) / 360 * W * np.cos(np.radians(lat)), np.ptp(big[:, 1]) / 180 * H


SHORT = {'US': 'United States', 'CD': 'DR Congo', 'RU': 'Russia', 'CF': 'Central\nAfrican Rep.', 'SA': 'Saudi\nArabia', 'GB': 'United\nKingdom', 'ZA': 'South\nAfrica', 'PG': 'Papua\nNew Guinea', 'NZ': 'New\nZealand', 'AE': 'UAE', 'GL': 'Greenland'}
NONE = {'AQ', 'TW', 'EH', 'PS', 'XK', 'SOL', 'KAS', 'CYN'}  # nothing written where a name is argued about
AT = {'US': (-99, 39.5), 'RU': (96, 62), 'CA': (-107, 57), 'IN': (79, 22.2), 'CN': (103, 35), 'BR': (-52, -9), 'NO': (9.5, 61), 'CL': (-71, -33), 'JP': (138.6, 36.6), 'GB': (-1.8, 53), 'IT': (12.6, 42.7), 'AU': (134, -25)}
names = []
for code, polys, p in lands:
    if code in NONE or p['LABELRANK'] > 5: continue
    text = SHORT.get(code, p['NAME'])
    if code in AT: p['LABEL_X'], p['LABEL_Y'] = AT[code]
    wide, tall = fits(p, polys); long = max(len(t) for t in text.split('\n'))
    size = min(wide * .84 / (long * .56), tall * .5, 46)
    if code in OPEN: size = max(size, 17)
    if size < 11.5: continue
    names.append((text, p['LABEL_X'], p['LABEL_Y'], size, size * .05, False))
print(len(names), 'names')
words(names, INK, .92, ('#fff3d6', .34))
words([('Pacific\nOcean', -140, 4, 62, 8, True), ('Pacific\nOcean', 165, 18, 44, 6, True), ('Atlantic\nOcean', -38, 28, 46, 6, True), ('Atlantic\nOcean', -14, -24, 42, 6, True), ('Indian\nOcean', 78, -20, 48, 6, True), ('Southern Ocean', 60, -58, 30, 5, True), ('Arctic Ocean', 0, 79, 22, 4, True), ('Arabian\nSea', 64.5, 15, 22, 2, True), ('Bay of\nBengal', 88.5, 14.5, 20, 2, True), ('Mediterranean Sea', 18.5, 34.6, 15, 1.5, True)], '#d9ebe6', .62)

rng = np.random.default_rng(5)
grain = cv2.GaussianBlur(rng.normal(0, 1, (H, W)).astype(np.float32), (0, 0), .8)[..., None]
img = np.clip(img * (1 + grain * .022), 0, 255).astype(np.uint8)
cv2.imwrite(f'{OUT}/earth.webp', img, [cv2.IMWRITE_WEBP_QUALITY, 80])
cv2.imwrite(f'{OUT}/earth-small.webp', cv2.resize(img, (W // 2, H // 2), interpolation=cv2.INTER_AREA), [cv2.IMWRITE_WEBP_QUALITY, 84])
for f in ('earth.webp', 'earth-small.webp'): print(f, os.path.getsize(f'{OUT}/{f}') // 1024, 'KB')
