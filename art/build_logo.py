"""The logo: "wayknown" in the heaviest Source Serif 4, set tight, "way" navy, "known" and the dot red. Writes src/lib/logo.ts, the favicon and the app icons.
Until 29 December 2026 the game was called roamly; its logo was traced from the owner's picture and this one keeps its weight, contrast and dot.
Needs fonttools, brotli, uharfbuzz and playwright with chromium, and npm install. Run: python3 art/build_logo.py"""
import tempfile
from pathlib import Path

import uharfbuzz as hb
from fontTools.pens.boundsPen import BoundsPen
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
FONT = ROOT / 'node_modules/@fontsource-variable/source-serif-4/files/source-serif-4-latin-opsz-normal.woff2'
NAVY, IVORY, RED = '#102b40', '#faf3e5', '#cb2919'
TRACK, DOT = -12, 80

font = instancer.instantiateVariableFont(TTFont(FONT), {'wght': 900, 'opsz': 60})
font.flavor = None
with tempfile.NamedTemporaryFile(suffix='.ttf') as f:
    font.save(f.name)
    shaper = hb.Font(hb.Face(hb.Blob.from_file_path(f.name)))
glyphs = font.getGlyphSet()


def outline(text):
    """The outlines of a word, letter by letter, on a baseline at y 0, and its box: left, top, right, bottom"""
    buf = hb.Buffer()
    buf.add_str(text)
    buf.guess_segment_properties()
    hb.shape(shaper, buf)
    letters, box, x = [], BoundsPen(glyphs), 0
    for info, pos in zip(buf.glyph_infos, buf.glyph_positions):
        svg = SVGPathPen(glyphs, ntos=lambda v: f'{v:.0f}')
        for pen in (svg, box):
            glyphs[font.getGlyphName(info.codepoint)].draw(TransformPen(pen, (1, 0, 0, -1, x, 0)))
        letters.append(svg.getCommands())
        x += pos.x_advance + TRACK
    return letters, box.bounds


letters, (l, t, r, b) = outline('wayknown')
dot = (r + DOT + 4, 12 - DOT, DOT)  # it stands a hair below the line, as round things must
box = f'{l:.0f} {t:.0f} {dot[0] + DOT - l:.0f} {b - t:.0f}'
(ROOT / 'src/lib/logo.ts').write_text(
    '/** The logo as outlines, written by art/build_logo.py. Draw it in LOGO.box: way in navy (or ivory on dark), known and the dot in red. */\n'
    f"export const LOGO = {{ box: '{box}', way: '{''.join(letters[:3])}', known: '{''.join(letters[3:])}', dot: [{dot[0]:.0f}, {dot[1]:.0f}, {DOT}] }} as const;\n")


def tile(size, k, corner):
    """The app icon: w and its dot, k = share of the tile's width"""
    (path,), (l, t, r, b) = outline('w')
    cx = r + DOT * 0.72
    wide = cx + DOT - l
    s = size * k / wide
    x, y = (size - wide * s) / 2 - l * s, (size + (b - t) * s) / 2 - b * s
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {size} {size}"><rect width="{size}" height="{size}" rx="{corner}" fill="{NAVY}"/>'
            f'<g transform="translate({x:.2f} {y:.2f}) scale({s:.4f})"><path fill="{IVORY}" d="{path}"/><circle cx="{cx:.0f}" cy="{12 - DOT}" r="{DOT}" fill="{RED}"/></g></svg>')


(ROOT / 'public/favicon.svg').write_text(tile(64, .74, 14))
with sync_playwright() as p:
    page = p.chromium.launch().new_page()
    for size in (180, 192, 512):
        page.set_viewport_size({'width': size, 'height': size})
        page.set_content(f'<style>body{{margin:0}}svg{{display:block;width:{size}px}}</style>' + tile(size, .62, 0))
        page.screenshot(path=ROOT / f'public/icon-{size}.png')
