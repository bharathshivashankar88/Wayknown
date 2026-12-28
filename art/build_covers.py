"""One design for every country's stamps: the cover stamp on Home, and the five level stamps.
Same paper, same frame, same name banner, same flag plaque; only the painting, colour and names change.
  python3 art/build_covers.py [iso ...]
"""
import base64, io, math, sys
import numpy as np
from PIL import Image, ImageEnhance, ImageFilter
from playwright.sync_api import sync_playwright
from build_stamps import GOLD, LEVELS, NONE, ROOT, W, H, pattern, uri

# own name, its font, English name, ink of the cover, painting (file, box), place(s) on the level stamps
JP = ['MOUNT FUJI', 'TOKYO TOWER', 'FUSHIMI INARI', 'SHIRAKAWA-GO', 'YAKUSHIMA']
C = {
    'jp': ('日本', None, 'JAPAN', '#0f5c56', JP),
    'in': ('भारत', 'D', 'INDIA', '#8c2f2a', ['TAJ MAHAL', 'HAWA MAHAL', 'VARANASI', 'HAMPI', 'ROOT BRIDGES']),
    'it': ('ITALIA', 'S', 'ITALY', '#2f5d34', ['COLOSSEUM', 'VENICE', 'MANAROLA', 'ALBEROBELLO', 'CIVITA']),
    'eg': ('مصر', 'A', 'EGYPT', '#8a5a1c', ['GIZA', 'KARNAK', 'ABU SIMBEL', 'SIWA', 'WHITE DESERT']),
    'br': ('BRASIL', 'S', 'BRAZIL', '#0d6b4d', ['SUGARLOAF', 'IGUAÇU', 'OLINDA', 'LENÇÓIS', 'AMAZON']),
    'mx': ('MÉXICO', 'S', 'MEXICO', '#1b5c70', ['CHICHÉN ITZÁ', 'GUANAJUATO', 'TULUM', 'HIERVE EL AGUA', 'MONARCH FOREST']),
}
# where the cover picture starts on the first painting, from the top
TOP = {'in': 330, 'it': 300, 'eg': 345, 'br': 229, 'mx': 345}
CREAM = '#f8ebd0'
spokes = ''.join(f'<path d="M45 30L{45+8.6*math.cos(k*math.pi/12):.2f} {30+8.6*math.sin(k*math.pi/12):.2f}"/>' for k in range(24))
FLAG = {  # 90 by 60
    'jp': '<rect width="90" height="60" fill="#fff"/><circle cx="45" cy="30" r="18" fill="#c8102e"/>',
    'in': f'<rect width="90" height="20" fill="#ff9933"/><rect y="20" width="90" height="20" fill="#fff"/><rect y="40" width="90" height="20" fill="#138808"/><g stroke="#0a2a6b" stroke-width=".7" fill="none"><circle cx="45" cy="30" r="8.6" stroke-width="1.4"/>{spokes}</g>',
    'it': '<rect width="30" height="60" fill="#008c45"/><rect x="30" width="30" height="60" fill="#fff"/><rect x="60" width="30" height="60" fill="#cd212a"/>',
    'eg': '<rect width="90" height="20" fill="#ce1126"/><rect y="20" width="90" height="20" fill="#fff"/><rect y="40" width="90" height="20" fill="#111"/><path fill="#c09300" d="M45 22.500c1.500 0 2.400 1 2.300 2.200l4.200-1.200v9.500l-3.700 1.700 1.700 2.800h-9l1.700-2.800-3.700-1.700v-9.500l4.200 1.200c-.1-1.200.8-2.200 2.300-2.200z"/>',
    'br': '<rect width="90" height="60" fill="#009739"/><path d="M45 6L82 30 45 54 8 30Z" fill="#fedd00"/><circle cx="45" cy="30" r="13" fill="#012169"/><path d="M32.500 27.500a24 24 0 0 1 25 6" fill="none" stroke="#fff" stroke-width="2.200"/>',
    'mx': '<rect width="30" height="60" fill="#006847"/><rect x="30" width="30" height="60" fill="#fff"/><rect x="60" width="30" height="60" fill="#ce1126"/><path d="M39 31a6.500 6.500 0 0 0 12 0" fill="none" stroke="#2f7d3b" stroke-width="2"/><path d="M41 25c2-3 6-3 8 0l1.500 4-3 3h-4l-3.500-2z" fill="#7a4a1e"/>',
}
notch = lambda x, y, w, h, n: f'M{x+n} {y}H{x+w-n}A{n} {n} 0 0 0 {x+w} {y+n}V{y+h-n}A{n} {n} 0 0 0 {x+w-n} {y+h}H{x+n}A{n} {n} 0 0 0 {x} {y+h-n}V{y+n}A{n} {n} 0 0 0 {x+n} {y}Z'
PRESS = '<filter id="press" x="-10%" y="-10%" width="120%" height="130%"><feDropShadow dx="0" dy="2" stdDeviation="2.200" flood-color="#000" flood-opacity=".4"/></filter>'


def banner(cx, y, w, h, name, ink, size):
    """The country's name on a paper scroll, the same on every stamp."""
    x = cx - w / 2; size = min(size, (w - 44) / (len(name) * .83))  # long names get smaller letters
    return f'''<g filter="url(#press)"><path d="{notch(x, y, w, h, h * .26)}" fill="{CREAM}"/></g><path d="{notch(x + 6, y + 6, w - 12, h - 12, h * .22)}" fill="none" stroke="{ink}" stroke-width="2.200"/>
<text x="{cx}" y="{y + h / 2 + size * .335}" text-anchor="middle" font-family="S" font-size="{size}" font-weight="800" letter-spacing="3" fill="{ink}">{name}</text>'''


def plaque(cx, y, w, iso, ink):
    h = w * .52; fw = w * .56; s = fw / 90; x = cx - w / 2
    return f'''<g filter="url(#press)"><rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{h / 2}" fill="{CREAM}"/></g><rect x="{x + 5}" y="{y + 5}" width="{w - 10}" height="{h - 10}" rx="{h / 2 - 5}" fill="none" stroke="{ink}" stroke-width="2.200"/>
<g transform="translate({cx - fw / 2} {y + h / 2 - 30 * s}) scale({s})">{FLAG[iso]}<rect width="90" height="60" fill="none" stroke="#000" stroke-opacity=".25" stroke-width="1"/></g>'''


def cover(iso, pic):
    """560 by 500, landscape."""
    _, _, name, ink, _ = C[iso]
    pw, ph, tile = pattern(1, CREAM, 1.4); tile = tile.replace('FILL', ink)
    win = 'M62 150C62 96 92 66 146 66H414C468 66 498 96 498 150V350C498 404 468 434 414 434H146C92 434 62 404 62 350Z'
    holes = ''.join(f'<circle cx="{x}" cy="{y}" r="8.300"/>' for x, y in [(k * 560 / 23, e) for k in range(24) for e in (0, 500)] + [(e, k * 500 / 21) for k in range(22) for e in (0, 560)])
    return f'''<svg xmlns="http://www.w3.org/2000/svg" width="560" height="500"><defs>{PRESS}<pattern id="p" width="{pw}" height="{ph}" patternUnits="userSpaceOnUse"><g opacity=".34">{tile}</g></pattern>
<mask id="m"><rect width="560" height="500" fill="#fff"/><g fill="#000">{holes}</g></mask><clipPath id="w"><path d="{win}"/></clipPath></defs><g mask="url(#m)">
<rect width="560" height="500" fill="{CREAM}"/><rect x="30" y="30" width="500" height="440" fill="{ink}"/><rect x="30" y="30" width="500" height="440" fill="url(#p)"/>
<rect x="37" y="37" width="486" height="426" fill="none" stroke="{CREAM}" stroke-width="2.400"/>
<image href="{pic}" x="62" y="66" width="436" height="368" preserveAspectRatio="xMidYMid slice" clip-path="url(#w)"/>
<path d="{win}" fill="none" stroke="{ink}" stroke-width="12"/><path d="{win}" fill="none" stroke="{CREAM}" stroke-width="4"/>
{banner(280, 36, 312, 84, name, ink, 47)}{plaque(280, 370, 196, iso, ink)}</g></svg>'''


def level(iso, i, pic, kanji, empty=False):
    native, face, name, _, places = C[iso]
    lv, ink, deep, line, plate, words = NONE if empty else LEVELS[i]
    pw, ph, tile = pattern(i, line if i < 4 else '#d9a441', 1.4); tile = tile.replace('FILL', ink)
    size = min(74, 74 * 6.9 / (len(lv) * .98)); top = 'url(#gold)' if i == 4 else CREAM; dark = '#120e0a' if i == 4 else deep
    n = 0 if empty else i + 1
    bloom = lambda x, on: f'<g transform="translate({x} 832)" fill="{line if on else "none"}" stroke="{line}" stroke-width="2.400">' + ''.join(f'<ellipse cy="-15" rx="9.500" ry="13" transform="rotate({a})"/>' for a in range(0, 360, 72)) + f'<circle r="5.500" fill="{ink}"/></g>'
    win = 'M60 262C60 205 92 172 150 172H410C468 172 500 205 500 262V752H60Z'
    word = f'<image href="{kanji[i == 4]}" x="144" y="61" width="176" height="82"/>' if face is None else f'<text x="232" y="{121 if face == "S" else 126}" text-anchor="middle" font-family="{face}" font-size="{min(54, 300 / (len(native) * .8)) if face == "S" else 62}" font-weight="700" letter-spacing="{3 if face == "S" else 0}" fill="{dark}">{native}</text>'
    where = name if empty else f'{name}, {places[i]}'
    return f'''<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}"><defs>{GOLD}{PRESS}
<pattern id="p" width="{pw}" height="{ph}" patternUnits="userSpaceOnUse"><g opacity="{[.3,.34,.36,.4,.62][i]}">{tile}</g></pattern><clipPath id="w"><path d="{win}"/></clipPath></defs>
<rect x="32" y="34" width="496" height="1062" fill="{ink}"/><rect x="32" y="34" width="496" height="1062" fill="url(#p)"/>
<image href="{pic}" x="60" y="172" width="440" height="580" preserveAspectRatio="xMidYMid slice" clip-path="url(#w)"/>
<rect x="39" y="41" width="482" height="1048" fill="none" stroke="{line}" stroke-width="{4 if i == 4 else 2.6}"/>
<path d="{win}" fill="none" stroke="{deep}" stroke-width="11"/><path d="{win}" fill="none" stroke="{line}" stroke-width="{6 if i == 4 else 4}"/>
{banner(280, 182, 362, 98, name, deep, 51)}{plaque(280, 628, 240, iso, deep)}
<g filter="url(#press)"><path d="{notch(56, 54, 352, 96, 24)}" fill="{top}"/></g><path d="{notch(63, 61, 338, 82, 21)}" fill="none" stroke="{deep}" stroke-width="2.400"/>{word}
<g filter="url(#press)"><circle cx="463" cy="101" r="43" fill="{plate if i > 2 else CREAM}" stroke="{line}" stroke-width="3"/></g>
<text x="463" y="117" text-anchor="middle" font-family="S" font-size="47" font-weight="800" letter-spacing="-1" fill="{words}">{n * 10}</text>
{''.join(bloom(120 + 80 * k, k < n) for k in range(5))}
<g filter="url(#press)"><path d="{notch(52, 912, 456, 166, 22)}" fill="{plate}" stroke="{line}" stroke-width="{4 if i > 2 else 0}"/></g><path d="{notch(61, 921, 438, 148, 19)}" fill="none" stroke="{line if i > 2 else deep}" stroke-width="2"/>
<text x="280" y="{1000 + (size - 74) * .2:.1f}" text-anchor="middle" font-family="S" font-size="{size:.1f}" font-weight="800" letter-spacing="1" textLength="{min(404, len(lv) * size * .84):.0f}" fill="{words}">{lv}</text>
<path d="M88 1016H472" stroke="{line if i > 2 else deep}" stroke-width="1.600"/>
<text x="280" y="1049" text-anchor="middle" font-family="S" font-size="{24 if len(where) < 21 else 20}" font-weight="700" letter-spacing="1.200" fill="{words}">{where}</text></svg>'''


def from_paintings(iso, full):
    """The map in squares (the first painting), the row under it, and the paintings beside the stories."""
    out = ROOT / 'public/art' / iso
    big = full[0].crop((0, 215, 1024, 1416)).resize((1080, 1267), Image.LANCZOS)
    big.save(out / 'colour.webp', quality=84, method=6)
    Image.blend(ImageEnhance.Color(big).enhance(.32), Image.new('RGB', big.size, '#f6ead2'), .62).save(out / 'faded.webp', quality=74, method=6)
    for k, f in enumerate(full, 1):
        f.crop((100, 370, 924, 1194)).resize((220, 220), Image.LANCZOS).save(out / f'scene-{k}.webp', quality=84, method=6)


def main():
    f = lambda p: base64.b64encode((ROOT / p).read_bytes()).decode()
    css = ''.join(f"@font-face{{font-family:{n};font-weight:200 900;src:url(data:font/woff2;base64,{f(p)})}}" for n, p in (('S', 'node_modules/@fontsource-variable/source-serif-4/files/source-serif-4-latin-wght-normal.woff2'), ('D', 'art/fonts/devanagari.woff2'), ('A', 'art/fonts/arabic.woff2')))
    paper = Image.open(ROOT / 'art/jp/original-1.webp').convert('RGBA')
    ink = np.asarray(paper.convert('RGB').crop((196, 60, 372, 142))).astype(float).mean(2)
    glyph = lambda c: uri(Image.fromarray(np.dstack([np.full(ink.shape, int(c[k:k + 2], 16)) for k in (1, 3, 5)] + [np.clip((150 - ink) / 70, 0, 1) * 255]).astype('uint8'), 'RGBA'))
    rng = np.random.default_rng(4)
    def grain(a, k=.42):
        h, w = a.shape[:2]; g = np.asarray(Image.fromarray((rng.random((h, w)) * 255).astype('uint8')).filter(ImageFilter.GaussianBlur(.8))).astype(float)
        a[..., :3] *= (1 + (g - g.mean()) / 255 * k)[..., None]; return Image.fromarray(np.clip(a, 0, 255).astype('uint8'), 'RGBA')
    (ROOT / 'public/art/cover').mkdir(exist_ok=True); (ROOT / 'public/art/flags').mkdir(exist_ok=True)
    grey = lambda im: Image.blend(im.convert('L').convert('RGB'), Image.new('RGB', im.size, '#efe6d3'), .55)
    with sync_playwright() as p:
        b = p.chromium.launch(); g = b.new_page(viewport={'width': W, 'height': H}); g2 = b.new_page(viewport={'width': 560, 'height': 500}, device_scale_factor=1.25)
        def shot(page, svg):
            page.set_content(f'<style>{css}*{{margin:0}}body{{background:transparent}}svg{{display:block}}</style>{svg}'); page.evaluate('document.fonts.ready'); page.wait_for_timeout(200)
            return np.asarray(Image.open(io.BytesIO(page.screenshot(omit_background=True))).convert('RGBA')).astype(float)
        for iso in sys.argv[1:] or C:
            (ROOT / f'public/art/flags/{iso}.svg').write_text(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 90 60">{FLAG[iso]}</svg>\n')
            if iso == 'jp':
                pics = [Image.open(ROOT / f'art/jp/original-{k}.webp').convert('RGB').crop((66, 176, 494, 900)) for k in range(1, 6)]
                # the full painting stays visible: the banner sits over its sky, the flag over its foot
                front = Image.open(ROOT / 'art/jp/original-1.webp').convert('RGB').crop((66, 215, 494, 576))
            elif (ROOT / f'art/{iso}/1.webp').exists():
                # five paintings of 1024 by 1536; a level without one yet borrows the first
                art = [ROOT / f'art/{iso}/{k}.webp' for k in range(1, 6)]
                full = [Image.open(a if a.exists() else art[0]).convert('RGB') for a in art]
                pics = [f.crop((0, 93, 1024, 1443)) for f in full]
                front = full[0].crop((0, TOP[iso], 1024, TOP[iso] + 864))
                from_paintings(iso, full)
            else:
                src = Image.open(ROOT / f'art/{iso}/stamp.webp').convert('RGB'); sw, sh = src.size
                big = src.crop((24, 22, sw - 26, sh - 28)); big = big.resize((big.width * 2, big.height * 2), Image.LANCZOS).filter(ImageFilter.UnsharpMask(2.2, 70, 2))
                pics = [big] * 5; front = src.crop((50, 44, sw - 50, sh - 50)); front = front.resize((front.width * 2, front.height * 2), Image.LANCZOS).filter(ImageFilter.UnsharpMask(2, 60, 2))
            grain(shot(g2, cover(iso, uri(front))), .3).save(ROOT / f'public/art/cover/{iso}.webp', quality=86, method=6)
            for i in range(-1, 5):
                k = max(i, 0); pic = pics[k] if i >= 0 else grey(pics[0])
                kan = (glyph(NONE[2] if i < 0 else LEVELS[k][2]), glyph('#120e0a'))
                r = Image.alpha_composite(paper, grain(shot(g, level(iso, k, uri(pic), kan, i < 0)))); r.putalpha(paper.getchannel('A'))
                out = ROOT / 'public/art' / iso
                r.save(out / f'stamp-{i+1}.webp', quality=86, method=6)
                if i >= 0: r.resize((168, 339), Image.LANCZOS).save(out / f'stamp-{i+1}-small.webp', quality=86, method=6)


if __name__ == '__main__':
    main()
