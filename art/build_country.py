"""Builds a country's map in squares and its row pictures from one landscape stamp painting (art/<iso>/stamp.webp).
Run build_covers.py afterwards: it makes the stamps themselves, in the design all countries share.
Used until a country has its own map and five paintings; then build_stamps.py takes over.
  python3 art/build_country.py in it eg br mx
"""
import base64, io, sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageEnhance, ImageFilter
from playwright.sync_api import sync_playwright
from build_stamps import GOLD, LEVELS, NONE, ROOT, W, H, pattern, uri

# name in its own language, font, landmark, the painting inside its paper edge
C = {
    'in': ('भारत', 'D', 'INDIA', 'TAJ MAHAL', (24, 22, 516, 420)),
    'it': ('ITALIA', 'S', 'ITALY', 'COLOSSEUM', (24, 24, 516, 456)),
    'eg': ('مصر', 'A', 'EGYPT', 'GIZA', (26, 22, 514, 420)),
    'br': ('BRASIL', 'S', 'BRAZIL', 'RIO DE JANEIRO', (26, 22, 514, 420)),
    'mx': ('MÉXICO', 'S', 'MEXICO', 'CHOLULA', (26, 22, 514, 418)),
}


def svg(iso, i, pic, empty=False):
    native, face, name, place, _ = C[iso]
    level, ink, deep, line, plate, words = NONE if empty else LEVELS[i]
    pw, ph, tile = pattern(i, line if i < 4 else '#d9a441', 1.4)
    tile = tile.replace('FILL', ink)
    notch = lambda x, y, w, h, n: f'M{x+n} {y}H{x+w-n}A{n} {n} 0 0 0 {x+w} {y+n}V{y+h-n}A{n} {n} 0 0 0 {x+w-n} {y+h}H{x+n}A{n} {n} 0 0 0 {x} {y+h-n}V{y+n}A{n} {n} 0 0 0 {x+n} {y}Z'
    size = min(74, 74 * 6.9 / (len(level) * .98))
    cream = '#f8ebd0'; top = 'url(#gold)' if i == 4 else cream; dark = '#120e0a' if i == 4 else deep
    n = 0 if empty else i + 1
    # one blossom per level, filled as the stamp gets rarer
    bloom = lambda x, on: f'<g transform="translate({x} 832)" fill="{line if on else "none"}" stroke="{line}" stroke-width="2.4">' + ''.join(f'<ellipse cy="-15" rx="9.5" ry="13" transform="rotate({a})"/>' for a in range(0, 360, 72)) + f'<circle r="5.5" fill="{ink}"/></g>'
    window = 'M60 262 C60 205 92 172 150 172 H410 C468 172 500 205 500 262 V752 H60 Z'
    ny = 121 if face == 'S' else 126
    return f'''<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}"><defs>{GOLD}
<pattern id="p" width="{pw}" height="{ph}" patternUnits="userSpaceOnUse"><g opacity="{[.3,.34,.36,.4,.62][i]}">{tile}</g></pattern><clipPath id="w"><path d="{window}"/></clipPath>
<filter id="press" x="-5%" y="-5%" width="110%" height="110%"><feDropShadow dx="0" dy="2" stdDeviation="2.2" flood-color="#000" flood-opacity=".38"/></filter></defs>
<rect x="32" y="34" width="496" height="1062" fill="{ink}"/><rect x="32" y="34" width="496" height="1062" fill="url(#p)"/>
<image href="{pic}" x="60" y="172" width="440" height="580" preserveAspectRatio="xMidYMid slice" clip-path="url(#w)"/>
<rect x="39" y="41" width="482" height="1048" fill="none" stroke="{line}" stroke-width="{4 if i == 4 else 2.6}"/>
<path d="{window}" fill="none" stroke="{deep}" stroke-width="11"/><path d="{window}" fill="none" stroke="{line}" stroke-width="{6 if i == 4 else 4}"/>
<g filter="url(#press)"><path d="{notch(56, 54, 352, 96, 24)}" fill="{top}"/></g><path d="{notch(63, 61, 338, 82, 21)}" fill="none" stroke="{deep}" stroke-width="2.4"/>
<text x="232" y="{ny}" text-anchor="middle" font-family="{face}" font-size="{54 if face == 'S' else 62}" font-weight="700" letter-spacing="{3 if face == 'S' else 0}" fill="{dark}">{native}</text>
<g filter="url(#press)"><circle cx="463" cy="101" r="43" fill="{plate if i > 2 else cream}" stroke="{line}" stroke-width="3"/></g>
<text x="463" y="117" text-anchor="middle" font-family="S" font-size="47" font-weight="800" letter-spacing="-1" fill="{words}">{n * 10}</text>
{''.join(bloom(120 + 80 * k, k < n) for k in range(5))}
<g filter="url(#press)"><path d="{notch(52, 912, 456, 166, 22)}" fill="{plate}" stroke="{line}" stroke-width="{4 if i > 2 else 0}"/></g>
<path d="{notch(61, 921, 438, 148, 19)}" fill="none" stroke="{line if i > 2 else deep}" stroke-width="2"/>
<text x="280" y="{1000 + (size - 74) * .2:.1f}" text-anchor="middle" font-family="S" font-size="{size:.1f}" font-weight="800" letter-spacing="1" textLength="{min(404, len(level) * size * .84):.0f}" fill="{words}">{level}</text>
<path d="M88 1016H472" stroke="{line if i > 2 else deep}" stroke-width="1.6"/>
<text x="280" y="1049" text-anchor="middle" font-family="S" font-size="{25 if len(place) < 12 else 20}" font-weight="700" letter-spacing="1.2" fill="{words}">{name if empty else name + ', ' + place}</text></svg>'''


def main(names):
    f = lambda p: base64.b64encode(p.read_bytes()).decode()
    css = ''.join(f"@font-face{{font-family:{n};font-weight:200 900;src:url(data:font/woff2;base64,{f(p)})}}" for n, p in (
        ('S', ROOT / 'node_modules/@fontsource-variable/source-serif-4/files/source-serif-4-latin-wght-normal.woff2'), ('D', ROOT / 'art/fonts/devanagari.woff2'), ('A', ROOT / 'art/fonts/arabic.woff2')))
    paper = Image.open(ROOT / 'art/jp/original-1.webp').convert('RGBA')
    rng = np.random.default_rng(4)
    with sync_playwright() as p:
        g = p.chromium.launch().new_page(viewport={'width': W, 'height': H})
        for iso in names:
            out = ROOT / 'public/art' / iso
            src = Image.open(ROOT / 'art' / iso / 'stamp.webp').convert('RGB').crop(C[iso][4])
            big = src.resize((1080, round(1080 * src.height / src.width)), Image.LANCZOS).filter(ImageFilter.UnsharpMask(2.2, 70, 2))
            big.save(out / 'colour.webp', quality=82, method=6)
            grey = Image.blend(ImageEnhance.Color(big).enhance(.32), Image.new('RGB', big.size, '#f6ead2'), .62)
            grey.save(out / 'faded.webp', quality=74, method=6)
            print(iso, big.size)
            # five different corners of the painting for the row under the map
            s = big.height * .52
            for k, (cx, cy) in enumerate(((.5, .5), (.27, .42), (.73, .42), (.27, .7), (.73, .7))):
                x, y = cx * big.width, cy * big.height
                big.crop((round(x - s / 2), round(y - s / 2), round(x + s / 2), round(y + s / 2))).resize((220, 220), Image.LANCZOS).save(out / f'scene-{k+1}.webp', quality=82)
            for i in range(-1, 5):
                pic = big if i >= 0 else Image.blend(big.convert('L').convert('RGB'), Image.new('RGB', big.size, '#efe6d3'), .55)
                g.set_content(f'<style>{css}*{{margin:0}}body{{background:transparent}}</style>{svg(iso, max(i, 0), uri(pic), i < 0)}')
                g.evaluate('document.fonts.ready'); g.wait_for_timeout(200)
                a = np.asarray(Image.open(io.BytesIO(g.screenshot(omit_background=True))).convert('RGBA')).astype(float)
                grain = np.asarray(Image.fromarray((rng.random((H, W)) * 255).astype('uint8')).filter(ImageFilter.GaussianBlur(.8))).astype(float)
                a[..., :3] *= (1 + (grain - grain.mean()) / 255 * .42)[..., None]
                r = Image.alpha_composite(paper, Image.fromarray(np.clip(a, 0, 255).astype('uint8'), 'RGBA')); r.putalpha(paper.getchannel('A'))
                r.save(out / f'stamp-{i+1}.webp', quality=86, method=6)
                if i >= 0: r.resize((168, 339), Image.LANCZOS).save(out / f'stamp-{i+1}-small.webp', quality=86, method=6)


main(sys.argv[1:])
