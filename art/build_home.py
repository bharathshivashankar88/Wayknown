"""Cuts the engraved details of Home out of the owner's mockups (26 Dec 2026). Args: globe screen, countries screen, tutorial screen."""
import sys
import cv2
import numpy as np
from PIL import Image

OUT = 'public/art/home/'
cover, shelf, how = [np.asarray(Image.open(p).convert('RGB')).astype(np.float32) for p in sys.argv[1:4]]


def save(name, rgb, alpha):
    a = np.clip(alpha, 0, 1)
    Image.fromarray(np.dstack([np.clip(rgb, 0, 255), a * 255]).astype(np.uint8), 'RGBA').save(f'{OUT}{name}.webp', quality=82, method=6)


def soft(shape, draw, blur):
    m = np.zeros(shape, np.uint8)
    draw(m)
    return cv2.GaussianBlur(m, (0, 0), blur).astype(np.float32) / 255


# the sea chart behind the globe: only its light lines, without globe, words, clouds and button
H = (360, 1300)
lum = cover[H[0]:H[1]].mean(2)
lines = np.clip((lum - cv2.GaussianBlur(cv2.erode(lum, np.ones((9, 9))), (0, 0), 6) - 14) / 95, 0, 1)


def busy(m):
    cv2.circle(m, (527, 893 - H[0]), 372, 255, -1)
    cv2.rectangle(m, (160, 0), (960, 560 - H[0]), 255, -1)
    cv2.circle(m, (1016, 420 - H[0]), 42, 255, -1)
    cv2.rectangle(m, (36, 975 - H[0]), (300, 1088 - H[0]), 255, -1)
    cv2.rectangle(m, (740, 1012 - H[0]), (1080, 1152 - H[0]), 255, -1)
    cv2.rectangle(m, (330, 1200 - H[0]), (760, 1300 - H[0]), 255, -1)


lines *= np.clip(1 - soft(lines.shape, busy, 5) * 1.6, 0, 1)
lines *= np.clip((H[1] - H[0] - np.arange(H[1] - H[0])) / 70, 0, 1)[:, None]
ivory = np.full((*lines.shape, 3), (250, 243, 229), np.float32)
save('chart-left', ivory[:, :330], lines[:, :330] * np.clip((330 - np.arange(330)) / 60, 0, 1))
save('chart-right', ivory[:, -330:], lines[:, -330:] * np.clip(np.arange(330) / 60, 0, 1))

# the two clouds in front of the globe
for name, (x0, y0, x1, y1) in {'cloud-left': (30, 970, 300, 1092), 'cloud-right': (745, 1008, 1080, 1160)}.items():
    crop = cover[y0:y1, x0:x1]
    r, g, b = crop[..., 0], crop[..., 1], crop[..., 2]
    pale = (crop.min(2) > 128) & (r - b < 85)
    body = cv2.morphologyEx(pale.astype(np.uint8), cv2.MORPH_CLOSE, np.ones((7, 7), np.uint8))
    n, lab, stats, _ = cv2.connectedComponentsWithStats(body)
    big = 1 + int(np.argmax(stats[1:, 4]))
    body = (lab == big).astype(np.uint8)
    flood = body.copy()
    cv2.floodFill(flood, np.zeros((body.shape[0] + 2, body.shape[1] + 2), np.uint8), (0, 0), 2)
    body[flood == 0] = 1
    if name == 'cloud-left':  # a coast and the rim of the globe touch it
        body[:24, 172:] = 0
        body[100:, 176:] = 0
    save(name, crop, cv2.GaussianBlur(body * 255, (0, 0), 0.8).astype(np.float32) / 255)


def on_paper(img, box, keep=None):
    """Ink on cream paper: the paper becomes see-through."""
    x0, y0, x1, y1 = box
    c = img[y0:y1, x0:x1]
    paper = np.median(c.reshape(-1, 3)[c.reshape(-1, 3).min(1) > 205], axis=0)
    a = np.clip((np.abs(paper - c).max(2) - 16) / 110, 0, 1)
    if keep is not None:
        a *= keep(a.shape)
    ink = np.where(a[..., None] > 0.02, (c - paper * (1 - a[..., None])) / np.maximum(a[..., None], 0.02), c)
    return ink, a


ink, a = on_paper(shelf, (715, 360, 1080, 492), lambda s: 1 - soft(s, lambda m: cv2.rectangle(m, (0, 0), (52, 108), 255, -1), 0.6))
save('sky', ink, a)
save('brush', *on_paper(shelf, (42, 464, 290, 498)))
ink, a = on_paper(how, (20, 474, 172, 702))
# petals are nearly as light as the paper, so the inside of the branch is kept whole
solid = cv2.morphologyEx((a > 0.22).astype(np.uint8), cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (7, 7)))
flood = solid.copy()
cv2.floodFill(flood, np.zeros((solid.shape[0] + 2, solid.shape[1] + 2), np.uint8), (0, 0), 2)
solid[flood == 0] = 1
s = cv2.GaussianBlur(solid * 255, (0, 0), 0.7).astype(np.float32) / 255
save('blossom', np.where(s[..., None] > 0.5, how[474:702, 20:172], ink), np.maximum(s, a))
