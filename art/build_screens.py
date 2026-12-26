"""Cuts emblems, laurels, the album's spine and ornaments out of the owner's mockups (26 Dec 2026), and draws the golden globe from real borders.
Args: visited screen, country screen, ranking screen, borders (geojson), folder with @iconify/json."""
import json
import math
import sys

import cv2
import numpy as np
from PIL import Image
from playwright.sync_api import sync_playwright

VISITED, COUNTRY, RANKING = [np.asarray(Image.open(p).convert('RGB')).astype(np.float32) for p in sys.argv[1:4]]
TEAL = '#1b5a5c'


def save(path, rgb, alpha, size=None):
    im = Image.fromarray(np.dstack([np.clip(rgb, 0, 255), np.clip(alpha, 0, 1) * 255]).astype(np.uint8), 'RGBA')
    if size:
        im = im.resize(size, Image.LANCZOS)
    im.save(f'public/art/{path}.webp', quality=74, method=6)


def ink_on_paper(img, box, low=16, high=110):
    x0, y0, x1, y1 = box
    c = img[y0:y1, x0:x1]
    paper = cv2.medianBlur(c.astype(np.uint8), 5).reshape(-1, 3)
    paper = np.median(paper[paper.min(1) > 195], axis=0)
    a = np.clip((np.abs(paper - c).max(2) - low) / high, 0, 1)
    return np.where(a[..., None] > 0.03, (c - paper * (1 - a[..., None])) / np.maximum(a[..., None], 0.03), c), a


# --- travellers' emblems: four of the owner's engravings, the others from free icons on the same medallion ---
for name, cy in {'dolphin': 1118, 'heron': 1235, 'ibex': 1350, 'fox': 1459}.items():
    c = RANKING[cy - 51 : cy + 51, 280 - 51 : 280 + 51].astype(np.uint8)
    big = cv2.resize(c, (240, 240), interpolation=cv2.INTER_CUBIC).astype(np.float32)
    big += (big - cv2.GaussianBlur(big, (0, 0), 1.6)) * 0.7
    yy, xx = np.mgrid[:240, :240]
    gray = 255 - big.mean(2)
    # the ring is not centred to the pixel: find it
    pts = np.argwhere(gray > 110)
    (cx, cyy), r = cv2.minEnclosingCircle(pts[:, ::-1].astype(np.float32)[np.hypot(pts[:, 1] - 120, pts[:, 0] - 120) < 121])
    save(f'emblems/{name}', big, np.clip(min(r, 118) - np.hypot(xx - cx, yy - cyy), 0, 1))

ICONS = {
    'albatross': 'game-icons:seagull', 'camel': 'game-icons:camel', 'condor': 'game-icons:vulture', 'crane': 'game-icons:heron',
    'falcon': 'game-icons:egyptian-bird', 'gecko': 'game-icons:gecko', 'koala': 'game-icons:koala', 'panda': 'game-icons:panda',
    'pelican': 'game-icons:eating-pelican', 'tiger': 'game-icons:tiger-head', 'toucan': 'game-icons:toucan', 'turtle': 'game-icons:sea-turtle',
    'whale': 'game-icons:sperm-whale', 'otter': 'fa6-solid:otter',
}
ROSE = ''.join(f'<path transform="rotate({a} 50 50)" d="M50 {t}L{50+w} 50H{50-w}Z" opacity="{o}"/>' for a, t, w, o in [(45, 27, 5, .55), (135, 27, 5, .55), (225, 27, 5, .55), (315, 27, 5, .55), (0, 14, 6.5, 1), (90, 14, 6.5, 1), (180, 14, 6.5, 1), (270, 14, 6.5, 1)]) + '<circle cx="50" cy="50" r="24" fill="none" stroke="#1b5a5c"/>'
sets = {}


def drawing(ref):
    a, b = ref.split(':')
    d = sets.setdefault(a, json.load(open(f'{sys.argv[5]}/{a}.json')))
    i = d['icons'][b]
    w, h = i.get('width', d.get('width', 16)), i.get('height', d.get('height', 16))
    s = 66 / max(w, h)
    return f'<g transform="translate({50 - w * s / 2} {50 - h * s / 2}) scale({s})">{i["body"]}</g>'


def medallion(body):
    sky = ''.join(f'<path d="M{50 - x} {y}H{50 + x}" stroke-dasharray="{9 + y % 7} {2 + y % 3}"/>' for y in range(9, 92, 3) for x in [math.sqrt(max(0, 42**2 - (y - 50) ** 2))])
    cut = ''.join(f'<path d="M{x} 0L{x - 40} 100"/>' for x in range(0, 142, 3))
    return f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="240" height="240" color="{TEAL}"><circle cx="50" cy="50" r="48" fill="#f7e9c9" stroke="{TEAL}" stroke-width="2.6"/><g stroke="{TEAL}" stroke-width=".45" opacity=".4">{sky}</g><circle cx="50" cy="50" r="44.300" fill="none" stroke="{TEAL}" stroke-width=".8"/><mask id="m"><g color="#fff" fill="#fff">{body}</g></mask><g stroke="#f7e9c9" stroke-width="3" stroke-linejoin="round" color="#f7e9c9" fill="#f7e9c9">{body}</g><g fill="{TEAL}">{body}</g><g mask="url(#m)" stroke="#f7e9c9" stroke-width=".55" opacity=".5">{cut}</g></svg>'''


with sync_playwright() as p:
    b = p.chromium.launch()
    g = b.new_page(viewport={'width': 240, 'height': 240}, device_scale_factor=2)
    for name, body in {**{k: drawing(v) for k, v in ICONS.items()}, 'compass': ROSE}.items():
        g.set_content(f'<body style="margin:0;background:transparent">{medallion(body)}')
        g.screenshot(path='/tmp/e.png', omit_background=True)
        Image.open('/tmp/e.png').resize((240, 240), Image.LANCZOS).save(f'public/art/emblems/{name}.webp', quality=88)
    b.close()

# --- laurels, album spine, rosette, ink stamp ---
for i, cy in enumerate((1116, 1233, 1348)):
    box = (88, cy - 38, 180, cy + 40)
    c = RANKING[box[1] : box[3], box[0] : box[2]]
    paper = np.median(c[:, :3].reshape(-1, 3), axis=0)
    a = np.clip((np.abs(paper - c).max(2) - 20) / 90, 0, 1)
    save(f'ornament/laurel-{i + 1}', np.where(a[..., None] > 0.03, (c - paper * (1 - a[..., None])) / np.maximum(a[..., None], 0.03), c), a)
spine = COUNTRY[640:1746, 12:78]
r, g_, b_ = spine[..., 0], spine[..., 1], spine[..., 2]
leather = ((r - b_ > 62) & (r < 236)) | (r < 105)
m = cv2.morphologyEx(leather.astype(np.uint8), cv2.MORPH_CLOSE, np.ones((9, 9), np.uint8))
n, lab, st, _ = cv2.connectedComponentsWithStats(m)
m = (lab == 1 + int(np.argmax(st[1:, 4]))).astype(np.uint8)
save('ornament/spine', spine, cv2.GaussianBlur(m * 255, (0, 0), 0.9).astype(np.float32) / 255)
ink, a = ink_on_paper(COUNTRY, (872, 668, 1032, 822), 5, 60)
yy, xx = np.mgrid[: a.shape[0], : a.shape[1]]
save('ornament/rosette', ink, a * np.clip((86 - np.hypot(xx - 98, yy - 56)) / 14, 0, 1))
save('ornament/stamper', *ink_on_paper(VISITED, (104, 690, 204, 802)))

# --- a golden globe over Asia, from the India-view borders ---
S = 1400
lon0, lat0 = math.radians(112), math.radians(20)
land = np.zeros((1800, 3600), np.uint8)
for f in json.load(open(sys.argv[4]))['features']:
    geo = f['geometry']
    for poly in [geo['coordinates']] if geo['type'] == 'Polygon' else geo['coordinates']:
        cv2.fillPoly(land, [np.int32([[(x + 180) * 10, (90 - y) * 10] for x, y in ring]) for ring in poly], 255)
yy, xx = np.mgrid[:S, :S]
x, y = (xx - S / 2) / (S / 2 - 6), -(yy - S / 2) / (S / 2 - 6)
q = 1 - x * x - y * y
z = np.sqrt(np.maximum(q, 0))
lat = np.arcsin(np.clip(y * math.cos(lat0) + z * math.sin(lat0), -1, 1))
lon = lon0 + np.arctan2(x, z * math.cos(lat0) - y * math.sin(lat0))
on = cv2.remap(land, (((np.degrees(lon) + 180) % 360) * 10).astype(np.float32), ((90 - np.degrees(lat)) * 10).astype(np.float32), cv2.INTER_LINEAR).astype(np.float32) / 255 * (q > 0)
coast = np.clip(cv2.morphologyEx((on > 0.5).astype(np.float32), cv2.MORPH_GRADIENT, np.ones((5, 5))), 0, 1)
hatch = (((xx * 0.5 + yy) % 9) < 3.2) * 0.75 * (on > 0.5)


def grid(v, step):
    d = np.abs((np.degrees(v) + step / 2) % step - step / 2)
    gy, gx = np.gradient(np.degrees(v))
    return np.clip(2.0 - d / np.maximum(np.hypot(gx, gy), 1e-3), 0, 1)


lines = np.maximum(grid(lon, 20), grid(lat, 20)) * 0.6 * (on < 0.5) * (q > 0.002)
rim = np.clip(3.2 - np.abs(np.hypot(x, y) - 0.997) * S / 2, 0, 1) * 0.9
a = np.maximum.reduce([coast, hatch, lines, rim]).astype(np.float32)
save('ornament/globe', np.full((S, S, 3), (222, 184, 112), np.float32), a, (560, 560))


# --- waves: rows of circles, in one colour, used as a mask ---
def waves(cols, rows):
    out = ''
    for row in range(rows):
        for col in range(cols + 1):
            cx, cy = col * 40 + (row % 2) * 20, row * 14 + 22
            out += f'<circle cx="{cx}" cy="{cy}" r="21" fill="#fff"/>' + ''.join(f'<circle cx="{cx}" cy="{cy}" r="{r}"/>' for r in (19, 14, 9, 4))
    return out


open('public/art/ornament/waves.svg', 'w').write(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 36"><mask id="a"><path d="M0 36V30Q26 2 58 8T112 26T160 36Z" fill="#fff"/></mask><g mask="url(#a)"><mask id="b"><g fill="#000" stroke="#fff" stroke-width="1.500">{waves(4, 3).replace("#fff", "#000")}</g></mask><rect width="160" height="36" mask="url(#b)"/></g></svg>')
