"""Turns the paintings into what a passport needs: single-ink pictures for the entry stamps, an engraved
watermark per country, and the worn-ink texture. Run from the repo root: python3 art/build_passport.py"""
import os
from math import cos, pi, sin

import cv2
import numpy as np
from PIL import Image

OUT = 'public/art/passport'
os.makedirs(OUT, exist_ok=True)
LEVEL = ['#3d434a', '#0c6a5c', '#17479a', '#5d2590', '#7a4d08']  # the ink of each level
THEME = {'jp': '#a3221c', 'in': '#a8500f', 'it': '#2f6044', 'eg': '#8a5a16', 'br': '#1c6b4a', 'mx': '#9b2a5a'}


def bgr(h):
    return [int(h[i:i + 2], 16) for i in (5, 3, 1)]


def lines(grey, sigma, sharp, dark, soft):
    """Extended difference of Gaussians: a painting becomes black line and solid shadow, as cut in rubber."""
    g = grey.astype(np.float32) / 255
    a, b = cv2.GaussianBlur(g, (0, 0), sigma), cv2.GaussianBlur(g, (0, 0), sigma * 1.6)
    d = (1 + sharp) * a - sharp * b
    return 1 - np.where(d >= dark, 1, 1 + np.tanh(soft * (d - dark)))


def save(path, ink, alpha, q=82):
    h, w = alpha.shape
    img = np.zeros((h, w, 4), np.uint8)
    img[..., :3] = bgr(ink)[::-1]
    img[..., 3] = np.clip(alpha * 255, 0, 255)
    Image.fromarray(img).save(path, quality=q, alpha_quality=55, method=6)


for iso, ink in THEME.items():
    for n in (5,):  # only the gold seal carries a picture; the other stamps are plain ink
        src = cv2.imread(f'public/art/{iso}/scene-{n}.webp')
        if iso in ('br', 'mx') and n > 3:  # the bottom of these still shows the edge of the painting's flag
            src = src[: int(src.shape[0] * 0.72), int(src.shape[1] * 0.14) : int(src.shape[1] * 0.86)]
        g = cv2.cvtColor(cv2.resize(src, (360, 360), interpolation=cv2.INTER_AREA), cv2.COLOR_BGR2GRAY)
        g = cv2.createCLAHE(2.0, (4, 4)).apply(g)
        g = cv2.bilateralFilter(g, 9, 40, 9)
        save(f'{OUT}/{iso}-{n}.webp', LEVEL[n - 1], lines(g, 1.5, 14, 0.5, 9))
    mark = cv2.imread(f'public/art/{iso}/landmark.webp', cv2.IMREAD_UNCHANGED)
    k = 700 / max(mark.shape[:2])
    mark = cv2.resize(mark, None, fx=k, fy=k, interpolation=cv2.INTER_CUBIC)
    cut = mark[..., 3].astype(np.float32) / 255
    on = (mark[..., :3] * cut[..., None] + 255 * (1 - cut[..., None])).astype(np.uint8)
    g = cv2.bilateralFilter(cv2.createCLAHE(2.0, (4, 4)).apply(cv2.cvtColor(on, cv2.COLOR_BGR2GRAY)), 9, 40, 9)
    tone = cv2.GaussianBlur(g, (0, 0), 3).astype(np.float32) / 255
    y, x = np.mgrid[0:g.shape[0], 0:g.shape[1]].astype(np.float32)
    # engraver's lines: closer to solid where the painting is dark
    rule = 0.5 + 0.5 * np.sin((y + 5 * np.sin(x / 42)) * 2 * np.pi / 6.5)
    hatch = np.clip((rule - tone * 1.05) * 5, 0, 1)
    save(f'{OUT}/{iso}-mark.webp', ink, np.maximum(lines(g, 1.6, 14, 0.42, 9), hatch * 0.8) * cut, 78)

# worn ink: white where the rubber touched the paper well
rng = np.random.default_rng(7)
def noise(scale, size=720):
    m = rng.random((size // scale + 2, size // scale + 2)).astype(np.float32)
    return cv2.resize(m, (size, size), interpolation=cv2.INTER_CUBIC)
blot = noise(120) * 0.5 + noise(45) * 0.32 + noise(12) * 0.18
grain = cv2.GaussianBlur(rng.random((720, 720)).astype(np.float32), (0, 0), 0.9)
grain = (grain - grain.min()) / (grain.max() - grain.min())
worn = np.clip(1.0 - np.clip((blot - 0.55) * 2.4, 0, 0.14) - np.clip((grain - 0.62) * 5, 0, 0.5) * np.clip((blot - 0.30) * 3.4, 0.1, 1), 0.3, 1)
cv2.imwrite(f'{OUT}/worn.webp', cv2.cvtColor((worn * 255).astype(np.uint8), cv2.COLOR_GRAY2BGR), [cv2.IMWRITE_WEBP_QUALITY, 60])


# ---- Security paper: a page of fine lines per country, each with a pattern from its streets, cloth and floors ----
W, H = 360, 500


def path(points, close=False):
    return 'M' + 'L'.join(f'{x:.1f} {y:.1f}' for x, y in points) + ('Z' if close else '')


def waves(y0, y1, n, amp, turns, twist, colour, op):
    """Bands of sine lines that cross each other: the guilloche of a banknote."""
    d = ''
    for k in range(n):
        f = k / (n - 1)
        d += path([(x, y0 + (y1 - y0) * f + amp * sin(x / W * 2 * pi * turns + f * twist) * cos(x / W * pi * 1.5 + f * 2)) for x in range(-4, W + 9, 6)])
    return f'<path d="{d}" fill="none" stroke="{colour}" stroke-width=".55" opacity="{op}"/>'


def rosette(cx, cy, r, petals, rings, depth, colour, op):
    d = ''
    for k in range(rings):
        turn = k * 2 * pi / petals / rings
        d += path([(cx + r * (0.62 + depth * cos(petals * t + turn * petals)) * cos(t), cy + r * (0.62 + depth * cos(petals * t + turn * petals)) * sin(t)) for t in (i * 2 * pi / 180 for i in range(180))], True)
    return f'<path d="{d}" fill="none" stroke="{colour}" stroke-width=".55" opacity="{op}"/>'


def tile(name, w, h, body, turn=0):
    return f'<pattern id="{name}" width="{w}" height="{h}" patternUnits="userSpaceOnUse" patternTransform="rotate({turn})">{body}</pattern>'


def fade(name, stops, x2=0, y2=1):
    return f'<linearGradient id="{name}-g" x2="{x2}" y2="{y2}">' + ''.join(f'<stop offset="{o}" stop-color="#fff" stop-opacity="{a}"/>' for o, a in stops) + f'</linearGradient><mask id="{name}"><rect width="{W}" height="{H}" fill="url(#{name}-g)"/></mask>'


def star(cx, cy, r, n, inner):
    return path([(cx + (r if i % 2 == 0 else r * inner) * sin(i * pi / n), cy - (r if i % 2 == 0 else r * inner) * cos(i * pi / n)) for i in range(2 * n)], True)


def page(iso, paper, edge, defs, body):
    open(f'{OUT}/{iso}-page.svg', 'w').write(
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="{W * 3}" height="{H * 3}"><defs><radialGradient id="p" cx=".5" cy=".45" r=".8"><stop offset="0" stop-color="{paper}"/><stop offset="1" stop-color="{edge}"/></radialGradient>{defs}</defs>'
        f'<rect width="{W}" height="{H}" fill="url(#p)"/>{body}</svg>')


LOW = [(0, 0.05), (0.45, 0.35), (1, 1)]
BOTH = [(0, 1), (0.3, 0.3), (0.65, 0.3), (1, 1)]

# Japan: seigaiha waves rising from the foot of the page, cherry blossom on the wind
sei = ''.join(f'<g fill="#fdf1ea" stroke="#c2574b" stroke-width=".7">' + ''.join(f'<circle cx="{x}" cy="{y}" r="{r}"/>' for r in (18, 13, 8, 3)) + '</g>' for x, y in ((0, 9), (36, 9), (18, 18), (0, 27), (36, 27)))
petal = ''.join(f'<path d="M0 0C-5 -4 -5 -11 -1.500 -13L0 -11.500L1.500 -13C5 -11 5 -4 0 0Z" transform="rotate({a})"/>' for a in range(0, 360, 72))
blossom = ''.join(f'<g transform="translate({x} {y}) rotate({a}) scale({s})">{petal}</g>' for x, y, a, s in ((320, 38, 10, 1.5), (296, 74, 40, 0.9), (338, 90, 70, 1.1), (30, 200, 20, 1.2), (335, 236, 55, 1.3), (18, 330, 35, 0.8), (180, 190, 15, 0.8)))
page('jp', '#fdf4ec', '#f8ddd4', tile('s', 36, 18, sei) + fade('f', LOW),
     waves(20, 210, 30, 16, 2, 5, '#c9483c', 0.3) + rosette(180, 330, 190, 16, 9, 0.2, '#c9483c', 0.22)
     + f'<rect width="{W}" height="{H}" fill="url(#s)" mask="url(#f)" opacity=".34"/><g fill="#e79a98" stroke="#c2574b" stroke-width=".5" opacity=".5">{blossom}</g>')

# India: a jaali screen of eight-pointed stars, marigold rosettes
jali = f'<path d="{star(20, 20, 13, 8, 0.72)}{star(20, 20, 6, 8, 0.6)}M20 7V0M20 33V40M7 20H0M33 20H40M10.800 10.800L0 0M29.200 10.800L40 0M10.800 29.200L0 40M29.200 29.200L40 40" fill="none" stroke="#c46a14" stroke-width=".8"/>'
page('in', '#fff5df', '#fbdcb2', tile('s', 40, 40, jali) + fade('f', BOTH),
     f'<rect width="{W}" height="{H}" fill="url(#s)" mask="url(#f)" opacity=".42"/>' + rosette(180, 325, 180, 24, 7, 0.16, '#c2452d', 0.24) + rosette(180, 325, 105, 12, 7, 0.24, '#1f7a5a', 0.26)
     + waves(26, 190, 24, 14, 3, 6, '#c46a14', 0.26))

# Italy: the interlaced oval of a Renaissance piazza, marble scales
twist = ''.join(path([(180 + (30 + 26 * a) * cos(sgn * a * 1.05 + k * pi / 6), 325 + (30 + 26 * a) * 1.0 * sin(sgn * a * 1.05 + k * pi / 6)) for a in (i * 0.25 for i in range(25))]) for k in range(12) for sgn in (1, -1))
scale = '<path d="M0 0a12 12 0 0 0 24 0M-12 12a12 12 0 0 0 24 0M12 12a12 12 0 0 0 24 0M5 0a7 7 0 0 0 14 0M-7 12a7 7 0 0 0 14 0M17 12a7 7 0 0 0 14 0" fill="none" stroke="#3a7a57" stroke-width=".75"/>'
page('it', '#f8f6e8', '#e2ead4', tile('s', 24, 24, scale) + fade('f', [(0, 1), (0.36, 0.12), (0.7, 0), (1, 0.6)]),
     f'<rect width="{W}" height="{H}" fill="url(#s)" mask="url(#f)" opacity=".45"/><path d="{twist}" fill="none" stroke="#b2452f" stroke-width=".8" opacity=".32"/>' + waves(20, 220, 30, 15, 2.5, 4, '#3a7a57', 0.26))

# Egypt: papyrus fibres, sunrays, a frieze of lotus
r2 = np.random.default_rng(3)
fibre = ''.join(f'M{r2.uniform(-40, 300):.0f} {y + r2.uniform(-1, 1):.1f}h{r2.uniform(60, 330):.0f}' for y in np.arange(3, H, 3.4)) + ''.join(f'M{x + r2.uniform(-1, 1):.1f} {r2.uniform(-40, 400):.0f}v{r2.uniform(60, 330):.0f}' for x in np.arange(3, W, 4.2))
rays = ''.join(path([(180 + 60 * cos(a), 330 + 60 * sin(a)), (180 + 420 * cos(a - 0.026), 330 + 420 * sin(a - 0.026)), (180 + 420 * cos(a + 0.026), 330 + 420 * sin(a + 0.026))], True) for a in (i * pi / 24 for i in range(48)))
lotus = '<g fill="none" stroke="#8a5a16" stroke-width="1"><path d="M15 26C15 18 15 10 15 3C11 9 10 17 15 26C20 17 19 9 15 3M15 26C10 20 5 14 3 8C4 17 8 23 15 26C22 23 26 17 27 8C25 14 20 20 15 26M0 28h30M0 31h30"/><circle cx="0" cy="22" r="2.500"/><circle cx="30" cy="22" r="2.500"/></g>'
page('eg', '#f8ebcb', '#e8cf98', tile('s', 30, 34, lotus),
     f'<path d="{fibre}" stroke="#9a7230" stroke-width=".5" opacity=".28" fill="none"/><path d="{rays}" fill="#d49a2c" opacity=".17"/><g opacity=".32"><rect y="0" width="{W}" height="34" fill="url(#s)"/><g transform="translate(0 {H}) scale(1 -1)"><rect width="{W}" height="34" fill="url(#s)"/></g></g>'
     + waves(48, 200, 22, 14, 2, 5, '#1f6f78', 0.22))

# Brazil: the black and white waves of the Copacabana pavement, in green
wave = '<path d="M0 10C12 -4 24 -4 36 10S60 24 72 10V24C60 38 48 38 36 24S12 10 0 24Z" fill="#1c7a55"/>'
page('br', '#f8f8dc', '#d9ebc4', tile('s', 72, 36, wave) + fade('f', [(0, 0.1), (0.35, 0.1), (0.75, 0.6), (1, 1)]),
     f'<rect width="{W}" height="{H}" fill="url(#s)" mask="url(#f)" opacity=".3"/>' + rosette(180, 325, 190, 9, 11, 0.24, '#d79a12', 0.38) + waves(18, 220, 32, 20, 1.5, 4, '#1c7a55', 0.3))

# Mexico: papel picado strung along the top, stepped frets along the foot
def flag(x, colour):
    holes = ''.join(f'<path d="{star(x + 24, 24, 11, 8, 0.55)}" fill="#fff6ea"/>') + ''.join(f'<circle cx="{x + 6 + i * 6}" cy="42" r="1.700" fill="#fff6ea"/>' for i in range(7)) + ''.join(f'<path d="M{x + a} {b}l4 4-4 4-4-4z" fill="#fff6ea"/>' for a, b in ((8, 8), (40, 8), (8, 30), (40, 30)))
    return f'<path d="M{x + 1} 2h46v46' + ''.join(f'q-3.800 7-7.660 0' for _ in range(6)) + f'z" fill="{colour}"/>{holes}'
bunting = ''.join(flag(i * 50 - 20 + 5, c) for i, c in enumerate(['#d6457f', '#e8912a', '#2a9a8f', '#8a4fb0', '#d6457f', '#e8912a', '#2a9a8f', '#8a4fb0']))
fret = '<path d="M0 30V24H6V18H12V12H18V6H30V18H24V12M30 30V24H36" fill="none" stroke="#9b2a5a" stroke-width="2"/>'
page('mx', '#fff6ea', '#fbd9cf', tile('s', 36, 30, fret) + fade('f', [(0, 0), (0.8, 0), (0.9, 1), (1, 1)]),
     f'<g opacity=".2">{bunting}</g>' + rosette(180, 325, 188, 20, 8, 0.18, '#d6457f', 0.28) + rosette(180, 325, 110, 10, 8, 0.24, '#2a9a8f', 0.3) + waves(60, 220, 24, 15, 2, 5, '#c05a2a', 0.26)
     + f'<g transform="translate(0 {H - 30 - 6})"><rect width="{W}" height="30" fill="url(#s)" opacity=".28"/></g>')

# Everyone's own pages: the globe's lines
globe = ''.join(path([(180 + 165 * cos(t) * c, 262 + 165 * sin(t)) for t in (i * pi / 40 for i in range(81))], True) for c in (0.18, 0.36, 0.53, 0.69, 0.82, 0.92, 0.98, 1)) + ''.join(path([(180 - 165 * cos(b), 262 + 165 * sin(b)), (180 + 165 * cos(b), 262 + 165 * sin(b))]) for b in (i * pi / 18 for i in range(-8, 9)))
page('own', '#fbf6e8', '#e3e6d6', '', waves(-10, 510, 62, 22, 2, 9, '#126d70', 0.24) + rosette(180, 262, 245, 18, 9, 0.14, '#b98a2e', 0.24) + f'<path d="{globe}" fill="none" stroke="#126d70" stroke-width=".7" opacity=".22"/>')

# the same engravings pressed in gold leaf, for the cover of a passport from there
for iso in THEME:
    a = np.asarray(Image.open(f'{OUT}/{iso}-mark.webp').convert('RGBA'))[..., 3].astype(np.float32) / 255
    h, w = a.shape
    y, x = np.mgrid[0:h, 0:w].astype(np.float32)
    sheen = 0.5 + 0.5 * np.sin((x * 0.8 + y) / 62)
    light = cv2.GaussianBlur(a, (0, 0), 1.2)
    edge = np.clip((np.roll(light, 2, (0, 1)) - light) * 1.6, -0.35, 0.35)  # stamped into the cover, so its rim catches light
    dark, bright = np.array([0xc2, 0x8f, 0x33], np.float32), np.array([0xfb, 0xe9, 0xb0], np.float32)
    gold = dark + (bright - dark) * np.clip(sheen * 0.75 + 0.2 - edge, 0, 1)[..., None]
    Image.fromarray(np.dstack([gold, a * 255]).clip(0, 255).astype(np.uint8)).save(f'{OUT}/{iso}-gold.webp', quality=84, alpha_quality=70, method=6)
