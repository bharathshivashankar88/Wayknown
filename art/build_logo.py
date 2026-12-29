"""The logo: the owner's lettering of 29 December 2026, "way" and the dot in red, "known" in navy. The letters are drawn as outlines
measured on his picture (art/logo-picture.png); units are its pixels, y downwards. Writes src/lib/logo.ts, the favicon and the app icons.
Needs playwright with chromium. Run: python3 art/build_logo.py, then npm run build and python3 art/build_share.py"""
import math
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
NAVY, IVORY, RED = '#102b40', '#faf3e5', '#cb2919'


def shape(*pts):
    """A closed outline: (x, y) a sharp corner, (x, y, r) a rounded one, (x1, y1, x2, y2, x, y) a curve to x, y"""
    n = len(pts)
    end = lambda p: p[-2:] if len(p) == 6 else p[:2]
    out = []
    for i, p in enumerate(pts):
        nxt = pts[(i + 1) % n]
        if len(p) == 3:
            x, y, r = p
            a, b = end(pts[i - 1]), nxt[:2]
            cut = []
            for q in (a, b):
                d = math.dist((x, y), q)
                c = min(r, d * .46)
                cut.append((x + (q[0] - x) * c / d, y + (q[1] - y) * c / d))
            out.append(('L', cut[0]))
            out.append(('Q', (x, y, *cut[1])))
        else:
            out.append(('C' if len(p) == 6 else 'L', p))
    first = out[0][1] if out[0][0] != 'C' else None
    return [('M', first)] + out[1:] + [('z', ())]


W = [shape((22.3, 60, 2.6), (44.3, 60, 3), (54.4, 96), (78.2, 59.5, 6), (86.2, 59.5, 5.5), (98.2, 96), (118.6, 60, 2.6), (140.3, 60, 1.8), (97.8, 129.6, 6), (90.8, 129.6, 5), (76.5, 92.4), (49.4, 129.6, 6.4), (43, 129.6, 5))]
A = [shape((146.6, 80.1), (143.9, 79, 141, 75.6, 141.2, 72.6), (141.9, 67, 153.5, 58, 171, 58), (187.5, 58, 197.6, 66.5, 197.6, 77), (197.6, 81.5, 196.9, 86, 196, 91), (189.6, 128.3, 3), (171.4, 128.3, 2.4), (170.6, 122.7), (165, 127.2, 158.5, 130.2, 151, 130.2), (137.5, 130.2, 129.2, 122, 129.2, 110.5), (129.2, 96, 141.5, 86, 162, 86), (167.5, 86, 171.7, 86.7, 175.8, 88.1), (176.6, 83), (177.4, 77.8, 173.8, 74, 166, 74), (160, 74, 153.6, 76.3, 149.2, 79), (148.2, 79.7, 147.4, 80.2, 146.6, 80.1)),
     shape((174.2, 97.8), (171.5, 97.5, 168.5, 97.3, 165.5, 97.3), (155, 97.3, 149, 102, 149, 108.5), (149, 113, 152, 116.2, 158, 116.2), (164.5, 116.2, 171, 111.7, 172.6, 107.5))]
Y = [shape((200.3, 60, 2.2), (222.4, 60, 2.8), (235.8, 97.4), (256.1, 60, 2.4), (278, 60, 1.8), (237, 129.6), (229, 142.5, 222.5, 151.5, 212, 157.7), (208.5, 159.7, 204.5, 160, 200.5, 160), (187.4, 160, 1.4), (200.5, 148.6, 212.5, 135.5, 222.8, 117.8))]
K = [shape((269.6, 127.9, 2.2), (290, 127.9, 2.4), (295.6, 96.3), (314, 127.9, 2.8), (335.8, 127.9, 2.4), (315.8, 91), (346.4, 60, 1.6), (323.7, 60, 2.8), (297.7, 86.4), (308.4, 28.9, 2.2), (287.8, 28.9, 2.4))]
N = [shape((337.7, 127.9, 2.2), (358, 127.9, 2.4), (365, 89.5), (367, 81, 373, 76, 380.5, 76), (387, 76, 390.4, 80.5, 389.2, 87.5), (381.7, 127.9, 2.2), (402.3, 127.9, 2.4), (409.6, 86.5), (412, 69.5, 404.8, 58, 389.5, 58), (381.5, 58, 374.5, 61.8, 369.1, 66.9), (369.9, 60, 1.8), (350, 60, 2.4))]
O = [shape((455, 58), (474, 58, 485.8, 70.5, 485.8, 89), (485.8, 112, 468, 130, 445, 130), (425, 130, 413.3, 117.5, 413.3, 99), (413.3, 76, 432, 58, 455, 58)),
     shape((452.5, 75.8), (441.5, 75.8, 433, 86, 433, 97.5), (433, 106.5, 438.7, 112.2, 447, 112.2), (458, 112.2, 466, 102, 466, 90.5), (466, 81.5, 461, 75.8, 452.5, 75.8))]


def path(letter, dx=0.0, narrow=1.0):
    """A letter as path data in tenths of a pixel, moved right by dx and narrowed from its left edge"""
    left = min(p[0] for part in letter for c, p in part if p)
    out = ''
    for part in letter:
        for c, p in part:
            out += c + ' '.join(f'{(((v - left) * narrow + left + dx) if i % 2 == 0 else v) * 10:.0f}' for i, v in enumerate(p))
    return out


way = path(W) + path(A) + path(Y)
known = path(K) + path(N) + path(O) + path(W, 464.2, .927) + path(N, 249)
(ROOT / 'src/lib/logo.ts').write_text(
    '/** The logo as outlines, written by art/build_logo.py. Draw it in LOGO.box: way and the dot in red, known in navy (ivory on dark). */\n'
    f"export const LOGO = {{ box: '222 289 6726 1311', base: 1279, way: '{way}', known: '{known}', dot: [6812, 1149, 136] }} as const;\n")


def tile(size, k, corner):
    """The app icon: w and its dot, k = share of the tile's width"""
    l, t, r, b, d = 223, 595, 1400, 1296, 136
    cx = 1300 + d
    s = size * k / (cx + d - l)
    x, y = (size - (cx + d - l) * s) / 2 - l * s, (size - (b - t) * s) / 2 - t * s
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {size} {size}"><rect width="{size}" height="{size}" rx="{corner}" fill="{NAVY}"/>'
            f'<g transform="translate({x:.2f} {y:.2f}) scale({s:.5f})"><path fill="{IVORY}" d="{path(W)}"/><circle cx="{cx}" cy="{b - d + 3}" r="{d}" fill="{RED}"/></g></svg>')


(ROOT / 'public/favicon.svg').write_text(tile(64, .74, 14))
with sync_playwright() as p:
    page = p.chromium.launch().new_page()
    for size in (180, 192, 512):
        page.set_viewport_size({'width': size, 'height': size})
        page.set_content(f'<style>body{{margin:0}}svg{{display:block;width:{size}px}}</style>' + tile(size, .62, 0))
        page.screenshot(path=ROOT / f'public/icon-{size}.png')
