"""The owner's logo, drawn as outlines over his picture. Writes src/lib/logo.ts, the favicon, the app icons and the logo on share.jpg.
Units: a quarter pixel of his picture, y downwards. Needs playwright with chromium. Run: python3 art/build_logo.py
With --share it also covers a small old logo at the top left of public/share.jpg; only for a fresh picture of Home."""
import base64
import sys
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
NAVY, IVORY, RED = '#102b40', '#faf3e5', '#cb2919'


def foot(l, r, a, b):
    """Down the right side of a stem, along its foot from tip b to tip a, and up the left side"""
    return f'L{r} 206C{r} 226 {r + 5} 231 {b} 237L{b} 241L{a} 241L{a} 237C{l - 5} 231 {l} 226 {l} 206'


def flag(l, tx, ty, cx, cy):
    """Up the left side to the pointed flag, then along its slope to the top corner"""
    return f'L{l} {ty + 34}C{l} {ty + 18} {l - 3} {ty + 13} {tx} {ty + 4}L{tx} {ty}C{tx + 20} {ty - 5} {tx + 42} {ty - 12} {cx - 8} {cy}L{cx} {cy}'


LETTER_R = 'M95 84L95 115C103 95 119 82 139 82C158 82 169 94 169 111C169 130 157 143 140 143C119 143 118 123 109 123C101 123 95 136 95 158' + foot(36, 95, 16, 127) + flag(36, 20, 107, 95, 84) + 'z'
LETTER_O = 'M245 82C296 82 333 116 333 164C333 212 296 247 245 247C194 247 157 212 157 164C157 116 194 82 245 82zM245 96C227 96 219 122 219 164C219 207 227 233 245 233C263 233 271 207 271 164C271 122 263 96 245 96z'
LETTER_A = 'M411 83C452 83 477 100 477 136L477 197C477 211 480 217 488 217C491 217 493 216 496 215L497 219C489 237 474 247 456 247C438 247 426 239 421 221C412 239 396 247 376 247C350 247 332 231 332 207C332 183 350 170 380 160L419 148L419 126C419 109 413 99 402 99C390 99 388 109 387 122C386 138 378 146 364 146C349 146 340 137 340 124C340 100 370 83 411 83zM419 160L408 164C393 170 387 180 387 196C387 210 393 219 403 219C410 219 416 215 419 209z'
LETTER_M = ('M556 84L556 114C566 94 584 82 608 82C633 82 648 93 651 114C661 94 679 82 703 82C733 82 746 100 746 132' + foot(688, 746, 676, 757)
            + 'L688 140C688 125 682 118 672 118C662 118 655 124 652 134' + foot(594, 652, 582, 663)
            + 'L594 140C594 125 588 118 578 118C568 118 560 124 556 134' + foot(500, 556, 488, 568) + flag(500, 487, 107, 556, 84) + 'z')
LETTER_L = 'M831 14' + foot(774, 831, 762, 850) + 'L774 70C774 53 771 48 755 40L755 36C780 30 800 24 823 14z'
LETTER_Y = 'M838 88L932 88L932 92C918 96 913 104 919 118L948 186L974 122C981 104 975 96 956 92L956 88L1021 88L1021 92C1008 96 1001 104 994 120L936 262C920 301 902 317 874 317C849 317 832 303 832 283C832 265 844 253 860 253C889 253 877 285 894 285C903 285 909 278 914 266L917 258L855 118C848 103 846 97 838 92z'
WORD = LETTER_R + LETTER_O + LETTER_A + LETTER_M + LETTER_L + LETTER_Y
BOX = '14 12 1030 306'

# moved to start at 0, 0 so a canvas can draw it anywhere
(ROOT / 'src/lib/logo.ts').write_text(
    '/** The logo as outlines, written by art/build_logo.py. Draw it in LOGO.box; the dot is always red. */\n'
    f"export const LOGO = {{ box: '{BOX}', word: '{WORD}', dot: [1012, 216, 28.5] }} as const;\n")


def tile(size, k, corner):
    """The app icon: r and its dot, k = share of the tile's width"""
    wide = 167
    s = size * k / wide
    x, y = (size - wide * s) / 2, (size - 159 * s) / 2
    g = f'translate({x:.2f} {y:.2f}) scale({s:.4f}) translate(-16 -82)'
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {size} {size}"><rect width="{size}" height="{size}" rx="{corner}" fill="{NAVY}"/>'
            f'<g transform="{g}"><path fill="{IVORY}" d="{LETTER_R}"/><circle cx="158" cy="216" r="25" fill="{RED}"/></g></svg>')


(ROOT / 'public/favicon.svg').write_text(tile(64, .6, 14))
with sync_playwright() as p:
    page = p.chromium.launch().new_page()
    for size in (180, 192, 512):
        page.set_viewport_size({'width': size, 'height': size})
        page.set_content(f'<style>body{{margin:0}}svg{{display:block;width:{size}px}}</style>' + tile(size, .54, 0))
        page.screenshot(path=ROOT / f'public/icon-{size}.png')
    if '--share' not in sys.argv:
        sys.exit()
    # the shared picture: the old small logo is covered with the sky beside it
    share = ROOT / 'public/share.jpg'
    pic = base64.b64encode(share.read_bytes()).decode()
    page.set_viewport_size({'width': 1200, 'height': 630})
    page.set_content(f'''<style>body{{margin:0}}div{{width:1200px;height:630px;position:relative;background:url(data:image/jpeg;base64,{pic})}}
      i{{position:absolute;left:0;top:0;width:300px;height:140px;background:url(data:image/jpeg;base64,{pic}) 0 -72px;-webkit-mask:linear-gradient(#000 82%,#0000),linear-gradient(90deg,#000 80%,#0000);-webkit-mask-composite:source-in}}
      svg{{position:absolute;left:40px;top:40px;width:270px}}</style><div><i></i><svg viewBox="{BOX}"><path fill="{IVORY}" d="{WORD}"/><circle cx="1012" cy="216" r="28.5" fill="{RED}"/></svg></div>''')
    page.wait_for_timeout(300)
    page.screenshot(path=share, type='jpeg', quality=88)
