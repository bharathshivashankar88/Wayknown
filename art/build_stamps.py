"""Builds a country's five finished stamps from its paintings.

Each level gets its own ink, pattern, printed value and name plate, so a rare stamp looks rare.
Run from the repo root:  python3 art/build_stamps.py jp
Needs: pillow, numpy, playwright (chromium).
"""
import base64, io, math, sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageFilter
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
COUNTRY = {
    'jp': {'name': 'JAPAN', 'places': ['MOUNT FUJI', 'TOKYO TOWER', 'FUSHIMI INARI', 'SHIRAKAWA-GO', 'YAKUSHIMA']},
}
# name, ink, darker ink, line on the frame, plate, words on the plate
LEVELS = [
    ('COMMON', '#4c5a63', '#36424a', '#f6e8cb', '#f8ebd0', '#36424a'),
    ('UNCOMMON', '#0c6a5c', '#084a41', '#f6e8cb', '#f8ebd0', '#084a41'),
    ('RARE', '#17479a', '#0d2f6e', '#f3ead6', '#f8ebd0', '#0d2f6e'),
    ('EPIC', '#5d2590', '#3d1463', '#e9e4f2', '#3d1463', '#f4eefc'),
    ('LEGENDARY', '#1b1611', '#0c0906', 'url(#gold)', '#120e0a', 'url(#gold)'),
]
# a day without a stamp
NONE = ('NEXT TIME', '#8d8a82', '#66635c', '#f6eedd', '#f6eedd', '#66635c')
W, H = 560, 1130


def pattern(level, stroke, width=1.6):
    """Traditional Japanese patterns, from plain stripes to tortoiseshell."""
    s = f'fill="none" stroke="{stroke}" stroke-width="{width}"'
    if level == 0:  # shima, stripes
        return 12, 12, f'<path d="M3 0V12M7 0V12" {s}/>'
    if level == 1:  # seigaiha, waves
        rings = lambda cx, cy: ''.join(f'<circle cx="{cx}" cy="{cy}" r="{r}" fill="FILL" stroke="{stroke}" stroke-width="{width}"/>' for r in (22, 15, 8))
        return 44, 22, ''.join(rings(x, y) for y, xs in ((0, (0, 44)), (11, (22,)), (22, (0, 44)), (33, (22,)), (44, (0, 44))) for x in xs)
    if level == 2:  # asanoha, hemp leaf
        a = 40; h = a * math.sqrt(3) / 2
        out = ''
        for r in range(-1, 3):
            for c in range(-1, 3):
                x, y = c * a + (r % 2) * a / 2, r * h
                for tri in (((x, y), (x + a, y), (x + a / 2, y + h)), ((x + a, y), (x + a / 2, y + h), (x + 1.5 * a, y + h))):
                    gx, gy = sum(p[0] for p in tri) / 3, sum(p[1] for p in tri) / 3
                    out += '<path d="M' + 'L'.join(f'{p[0]:.2f} {p[1]:.2f}' for p in tri) + 'Z' + ''.join(f'M{gx:.2f} {gy:.2f}L{p[0]:.2f} {p[1]:.2f}' for p in tri) + f'" {s}/>'
        return a, 2 * h, out
    if level == 3:  # shippo, seven treasures
        d = 36
        return d, d, ''.join(f'<circle cx="{x}" cy="{y}" r="{d/2}" {s}/>' for x, y in ((0, 0), (d, 0), (0, d), (d, d), (d / 2, d / 2)))
    # kikko, tortoiseshell
    r = 17; w = r * math.sqrt(3)
    hexa = lambda cx, cy, q: '<path d="M' + 'L'.join(f'{cx + q * math.sin(k * math.pi / 3):.2f} {cy + q * math.cos(k * math.pi / 3):.2f}' for k in range(6)) + f'Z" {s}/>'
    out = ''.join(hexa(x, y, q) for x, y in ((0, 0), (w, 0), (w / 2, 1.5 * r), (0, 3 * r), (w, 3 * r)) for q in (r, r * 0.55))
    return w, 3 * r, out


def uri(img, kind='PNG'):
    b = io.BytesIO(); img.save(b, kind)
    return 'data:image/png;base64,' + base64.b64encode(b.getvalue()).decode()


def cut(img, box, colour=None, dark=True):
    """Lifts printing off the original: dark ink (the name) or light petals."""
    a = np.asarray(img.convert('RGB').crop(box)).astype(float)
    l = a.mean(2)
    alpha = np.clip((150 - l) / 70, 0, 1) if dark else np.clip((l - 105) / 60, 0, 1)
    if colour:
        a[:] = [int(colour[i:i + 2], 16) for i in (1, 3, 5)]
    return Image.fromarray(np.dstack([a, alpha * 255]).astype('uint8'), 'RGBA')


def petals(img):
    b = cut(img, (50, 48, 132, 134), dark=False)
    y, x = np.mgrid[0:86, 0:82]
    a = np.asarray(b).copy()
    a[..., 3] = (a[..., 3] * np.clip((36.5 - np.hypot(x - 41, y - 42)) / 2, 0, 1)).astype('uint8')
    return Image.fromarray(a, 'RGBA')


GOLD = '''<linearGradient id="gold" gradientUnits="userSpaceOnUse" x1="30" y1="40" x2="530" y2="1090">
<stop offset="0" stop-color="#f7dc8c"/><stop offset=".12" stop-color="#c78f2c"/><stop offset=".26" stop-color="#fdf0b8"/><stop offset=".4" stop-color="#d19b36"/>
<stop offset=".55" stop-color="#a86f17"/><stop offset=".68" stop-color="#f8df95"/><stop offset=".82" stop-color="#cf9833"/><stop offset=".93" stop-color="#fff3c4"/><stop offset="1" stop-color="#bb8325"/></linearGradient>'''


def svg(iso, i, first):
    c = COUNTRY[iso]
    name, ink, deep, line, plate, words = LEVELS[i] if i >= 0 else NONE
    empty, i = i < 0, max(i, 0)
    pw, ph, tile = pattern(i, line if i < 4 else '#d9a441', 1.4)
    tile = tile.replace('FILL', ink)
    window = 'M60 262 C60 205 92 172 150 172 H410 C468 172 500 205 500 262 V905 H60 Z'
    notch = lambda x, y, w, h, n: f'M{x+n} {y}H{x+w-n}A{n} {n} 0 0 0 {x+w} {y+n}V{y+h-n}A{n} {n} 0 0 0 {x+w-n} {y+h}H{x+n}A{n} {n} 0 0 0 {x} {y+h-n}V{y+n}A{n} {n} 0 0 0 {x+n} {y}Z'
    kanji = uri(cut(first, (196, 60, 372, 142), deep if i < 4 else '#120e0a'))
    bloom = uri(petals(first))
    size = min(74, 74 * 6.9 / (len(name) * 0.98))
    value = 0 if empty else (i + 1) * 10
    cream = '#f8ebd0'
    top = 'url(#gold)' if i == 4 else cream
    return f'''<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}">
<defs>{GOLD}<pattern id="p" width="{pw}" height="{ph}" patternUnits="userSpaceOnUse"><g opacity="{[.3,.34,.36,.4,.62][i]}">{tile}</g></pattern>
<filter id="press" x="-5%" y="-5%" width="110%" height="110%"><feDropShadow dx="0" dy="2" stdDeviation="2.2" flood-color="#000" flood-opacity=".38"/></filter></defs>
<path fill-rule="evenodd" fill="{ink}" d="M32 34H528V1096H32Z {window}"/>
<path fill-rule="evenodd" fill="url(#p)" d="M32 34H528V1096H32Z {window}"/>
<rect x="39" y="41" width="482" height="1048" fill="none" stroke="{line}" stroke-width="{4 if i == 4 else 2.6}"/>
<path d="{window}" fill="none" stroke="{deep}" stroke-width="11"/>
<path d="{window}" fill="none" stroke="{line}" stroke-width="{6 if i == 4 else 4}"/>
<g filter="url(#press)"><path d="{notch(144, 54, 272, 96, 24)}" fill="{top}"/></g>
<path d="{notch(151, 61, 258, 82, 21)}" fill="none" stroke="{deep}" stroke-width="2.4"/>
<image href="{kanji}" x="192" y="61" width="176" height="82"/>
<image href="{bloom}" x="50" y="53" width="88" height="92"/>
<g filter="url(#press)"><circle cx="467" cy="101" r="41" fill="{plate if i > 2 else cream}" stroke="{line}" stroke-width="3"/></g>
<text x="467" y="{101 + 16}" text-anchor="middle" font-size="47" font-weight="800" letter-spacing="-1" fill="{words}">{value}</text>
<g filter="url(#press)"><path d="{notch(52, 922, 456, 156, 22)}" fill="{plate}" stroke="{line}" stroke-width="{4 if i > 2 else 0}"/></g>
<path d="{notch(61, 931, 438, 138, 19)}" fill="none" stroke="{line if i > 2 else deep}" stroke-width="2"/>
<text x="280" y="{1006 + (size - 74) * .2:.1f}" text-anchor="middle" font-size="{size:.1f}" font-weight="800" letter-spacing="1" textLength="{min(404, len(name) * size * .84):.0f}" fill="{words}">{name}</text>
<path d="M88 1021H472" stroke="{line if i > 2 else deep}" stroke-width="1.6"/>
<text x="280" y="1052" text-anchor="middle" font-size="25" font-weight="700" letter-spacing="1.5" fill="{words}">{c['name'] if empty else c['name'] + ', ' + c['places'][i]}</text>
</svg>'''


def main(iso):
    out = ROOT / 'public/art' / iso
    font = base64.b64encode((ROOT / 'node_modules/@fontsource-variable/source-serif-4/files/source-serif-4-latin-wght-normal.woff2').read_bytes()).decode()
    rng = np.random.default_rng(4)
    with sync_playwright() as p:
        g = p.chromium.launch().new_page(viewport={'width': W, 'height': H})
        first = Image.open(ROOT / 'art' / iso / 'original-1.webp').convert('RGBA')
        for i in range(-1, 5):
            # every painting on the same sheet of paper, so all five edges match
            o = first.copy()
            o.paste(Image.open(ROOT / 'art' / iso / f'original-{max(i, 0)+1}.webp').convert('RGBA').crop((50, 160, 510, 915)), (50, 160))
            if i < 0:
                art = o.crop((50, 160, 510, 915)).convert('L').convert('RGB')
                o.paste(Image.blend(art, Image.new('RGB', art.size, '#efe6d3'), 0.55), (50, 160))
            g.set_content(f'<style>@font-face{{font-family:S;font-weight:200 900;src:url(data:font/woff2;base64,{font})}}*{{margin:0}}body{{background:transparent}}text{{font-family:S}}</style>{svg(iso, i, first)}')
            g.evaluate('document.fonts.ready'); g.wait_for_timeout(150)
            f = np.asarray(Image.open(io.BytesIO(g.screenshot(omit_background=True))).convert('RGBA')).astype(float)
            # printed, not pasted: paper grain in the ink
            grain = np.asarray(Image.fromarray((rng.random((H, W)) * 255).astype('uint8')).filter(ImageFilter.GaussianBlur(0.8))).astype(float)
            f[..., :3] *= (1 + (grain - grain.mean()) / 255 * 0.42)[..., None]
            frame = Image.fromarray(np.clip(f, 0, 255).astype('uint8'), 'RGBA')
            r = Image.alpha_composite(o, frame); r.putalpha(o.getchannel('A'))
            r.save(out / f'stamp-{i+1}.webp', quality=90, method=6)
            if i < 0:
                continue
            r.resize((168, 339), Image.LANCZOS).save(out / f'stamp-{i+1}-small.webp', quality=88, method=6)
            # the wrapping paper behind the share page
            pw, ph, tile = pattern(i, '#d9a441' if i == 4 else '#fff', 1.4)
            (out / f'pattern-{i+1}.svg').write_text(f'<svg xmlns="http://www.w3.org/2000/svg" width="{pw:.3f}" height="{ph:.3f}" viewBox="0 0 {pw:.3f} {ph:.3f}"><g opacity="{.26 if i == 4 else .16}">{tile.replace("FILL", LEVELS[i][1])}</g></svg>')


if __name__ == "__main__":
    main(sys.argv[1])
