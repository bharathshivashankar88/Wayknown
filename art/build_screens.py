"""Cuts emblems, laurels, the album's spine and ornaments out of the owner's mockups (26 Dec 2026), and draws the golden globe from real borders.
Args: visited screen, country screen, ranking screen, borders (geojson), sheet of twenty animals, sheet of four animals."""
import json
import math
import sys

import cv2
import numpy as np
from PIL import Image

VISITED, COUNTRY, RANKING = [np.asarray(Image.open(p).convert('RGB')).astype(np.float32) for p in sys.argv[1:4]]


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


# --- travellers' emblems: all engraved by the owner ---
def cut(path, names, across):
    """Finds the outer rings on a sheet, reads them row by row, and makes each a true circle."""
    sheet = np.asarray(Image.open(path).convert('RGB')).astype(np.uint8)
    ink = (sheet.astype(int).sum(2) < 520).astype(np.uint8)
    rings = [b for b in map(cv2.boundingRect, cv2.findContours(ink, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)[0]) if b[2] > 200]
    assert len(rings) == len(names), len(rings)
    rings.sort(key=lambda b: b[1])
    rows = [sorted(rings[n : n + across]) for n in range(0, len(rings), across)]
    size = 480
    yy, xx = np.mgrid[:size, :size] - (size - 1) / 2
    for name, (x, y, w, h) in zip(names, sum(rows, [])):
        fit = np.float32([[size / w, 0, -x * size / w], [0, size / h, -y * size / h]])
        big = cv2.warpAffine(sheet, fit, (size, size), flags=cv2.INTER_AREA if w > size else cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)
        save(f'emblems/{name}', big.astype(np.float32), np.clip(size / 2 - 1.5 - np.hypot(xx, yy), 0, 1), (320, 320))


cut(sys.argv[5], 'albatross camel condor crane falcon gecko kingfisher koala lynx otter panda pelican puffin quokka swallow tern tiger toucan turtle whale'.split(), 5)
cut(sys.argv[6], 'dolphin fox heron ibex'.split(), 4)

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
