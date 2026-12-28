"""An engraved map for every country that has no paintings yet, and everything made from it: cover, five level stamps,
the map in squares, the wide postcard, the landmark, flags. The owner's paintings replace it, one country at a time.
  python3 art/build_atlas.py <admin_0_ind.geojson> <admin_1.geojson> <earth-topology.png> [ISO ...]
Shapes: Natural Earth, India's view, so India's official border is shown. Reads art/atlas.json and art/boxes.json."""
import base64, io, json, math, sys
from pathlib import Path
import cv2
import numpy as np
from PIL import Image, ImageEnhance, ImageFilter
from playwright.sync_api import sync_playwright
from shapely.geometry import box, shape
import build_covers as bc
from build_stamps import ROOT, uri, W, H

ATLAS = json.load(open(ROOT / 'art/atlas.json')); BOXES = json.load(open(ROOT / 'art/boxes.json'))
pick = sys.argv[4:] or list(ATLAS)
geo = json.load(open(sys.argv[1]))['features']; adm = json.load(open(sys.argv[2]))['features']
relief = cv2.imread(sys.argv[3], 0).astype(np.float32)
code = lambda p: {p.get('ISO_A2_EH'), p.get('ISO_A2')}
WORLD = [(code(f['properties']), shape(f['geometry']).buffer(0)) for f in geo]
# land, its shadow side, the ink of its lines
LAND = [('#d98a4b', '#a8532c', '#5c2a14'), ('#8fa85a', '#5b7a3a', '#2c4020'), ('#dfae4e', '#b27a28', '#5f3d10'), ('#c96f5c', '#96433a', '#4d1d1a'), ('#6fa58e', '#3f7763', '#173c30'), ('#b58aa6', '#7d5475', '#3d2338')]
rgb = lambda h: np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)], np.float32)


def paint(iso, w, h, safe, n):
    """`safe`: how much of the picture's left, top, right and bottom the frame will cover."""
    S = 2; w, h = w * S, h * S
    west, south, east, north = BOXES[iso]; k = math.cos(math.radians((south + north) / 2))
    l, t, r, b = safe; iw, ih = w * (1 - l - r), h * (1 - t - b)
    sc = min(iw / ((east - west) * k), ih / (north - south)) * 1.02
    ox = w * l + iw / 2 - (east + west) / 2 * k * sc; oy = h * t + ih / 2 + (north + south) / 2 * sc
    X = lambda lon: lon * k * sc + ox; Y = lambda lat: oy - lat * sc
    view = box((0 - ox) / k / sc, (oy - h) / sc, (w - ox) / k / sc, oy / sc).buffer(.2)
    def ring(c): return np.round(np.column_stack([X(np.array(c)[:, 0]), Y(np.array(c)[:, 1])]) * 16).astype(np.int32)
    def mask(g):
        m = np.zeros((h, w), np.uint8); g = g.intersection(view)
        for p in getattr(g, 'geoms', [g]):
            if p.geom_type == 'Polygon': cv2.fillPoly(m, [ring(q.coords) for q in (p.exterior, *p.interiors)], 255, cv2.LINE_AA, 4)
        return m
    own = np.zeros((h, w), np.uint8); near = own.copy(); lines = own.copy()
    for c, g in WORLD:
        if not g.intersects(view): continue
        if iso in c or (iso == 'CN' and c & {'HK', 'MO'}): own = np.maximum(own, mask(g))
        else:
            near = np.maximum(near, mask(g)); q = g.intersection(view)
            for p in getattr(q, 'geoms', [q]):
                if p.geom_type == 'Polygon': cv2.polylines(lines, [ring(p.exterior.coords)], True, 255, 2 * S, cv2.LINE_AA, 4)
    prov = np.zeros((h, w), np.uint8)
    for f in adm:
        if f['properties']['iso_a2'] != iso or not f['geometry']: continue
        g = shape(f['geometry']).buffer(0).intersection(view)
        for p in getattr(g, 'geoms', [g]):
            if p.geom_type == 'Polygon': cv2.polylines(prov, [ring(p.exterior.coords)], True, 255, S, cv2.LINE_AA, 4)
    # height of the land, lit from the north-west
    lon = ((np.arange(w) - ox) / k / sc + 180) / 360 * relief.shape[1] - .5; lat = (90 - (oy - np.arange(h)) / sc) / 180 * relief.shape[0] - .5
    mx, my = np.meshgrid(lon.astype(np.float32) % relief.shape[1], lat.astype(np.float32))
    z = cv2.GaussianBlur(cv2.remap(relief, mx, my, cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE), (0, 0), 5 * S)
    gx, gy = cv2.Sobel(z, cv2.CV_32F, 1, 0, ksize=5), cv2.Sobel(z, cv2.CV_32F, 0, 1, ksize=5)
    lit = (gx + gy); inside = own > 128; lit = np.clip(lit / (np.percentile(np.abs(lit[inside]), 92) + 1e-6 if inside.any() else 1), -1, 1)
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    o, e, li, pv = (a.astype(np.float32)[..., None] / 255 for a in (own, near, lines, prov))
    # the sea: a line for every wave, closer together near the shore, as engravers cut them
    d = cv2.distanceTransform((np.maximum(own, near) < 128).astype(np.uint8), cv2.DIST_L2, 5) / S
    sea = rgb('#1f7285') + (rgb('#5fb0b3') - rgb('#1f7285')) * np.exp(-d / 38)[..., None]
    wave = .5 + .5 * np.cos(2 * np.pi * np.sqrt(d * 1.05)); fade = np.exp(-d / 110)
    rule = .5 + .5 * np.sin(2 * np.pi * (yy / S + 1.6 * np.sin(xx / S / 26)) / 6.5)
    cut = np.clip((wave - .72) * 5, 0, 1) * fade * .75 + np.clip((rule - .72) * 4, 0, 1) * (1 - fade) * .34
    pic = sea + (rgb('#e9f2e2') - sea) * cut[..., None]
    # neighbours: plain paper, ruled
    ground = rgb('#eadfc2') - 26 * np.clip((.5 + .5 * np.sin(2 * np.pi * (xx + yy) / S / 7) - .7) * 4, 0, 1)[..., None]
    pic = pic * (1 - e) + ground * e; pic = pic * (1 - li * .55 * e) + rgb('#8a7550') * li * .55 * e
    # the country: colour, hills, and hatching where the hills turn from the sun
    top, low, ink = (rgb(c) for c in LAND[n % len(LAND)])
    tone = (lit * .5 + .5)[..., None]; body = low + (top * 1.08 + 10 - low) * np.clip(tone * 1.25, 0, 1)
    hatch = np.clip((.5 + .5 * np.sin(2 * np.pi * (yy - xx * .35 + 5 * lit) / S / 5.6) - .42 - .5 * tone[..., 0]) * 5, 0, 1)[..., None]
    body = body + (ink - body) * hatch * .5
    body = body + (ink - body) * pv * .34
    shade = cv2.GaussianBlur(np.roll(own, (7 * S, 5 * S), (0, 1)), (0, 0), 6 * S).astype(np.float32)[..., None] / 255
    pic *= 1 - .42 * shade * (1 - o)
    pic = pic * (1 - o) + body * o
    rim = cv2.morphologyEx(own, cv2.MORPH_GRADIENT, np.ones((3 * S, 3 * S), np.uint8)).astype(np.float32)[..., None] / 255
    pic = pic * (1 - rim) + ink * rim
    gold = np.clip((cv2.GaussianBlur(cv2.dilate(own, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (9 * S, 9 * S))), (0, 0), S * .8).astype(np.float32) / 255)[..., None] - o - rim * .5, 0, 1)
    pic = pic * (1 - gold * .9) + rgb('#fbf0cf') * gold * .9
    cap = ATLAS[iso]['capital']; cx, cy, a = X(cap[0]), Y(cap[1]), 11 * S
    star = np.array([[cx + (a if i % 2 == 0 else a * .42) * math.sin(i * math.pi / 5), cy - (a if i % 2 == 0 else a * .42) * math.cos(i * math.pi / 5)] for i in range(10)])
    pic = np.clip(pic, 0, 255).astype(np.uint8)
    cv2.circle(pic, (round(cx), round(cy)), round(a * 1.35), (251, 240, 207), -1, cv2.LINE_AA); cv2.fillPoly(pic, [np.round(star * 16).astype(np.int32)], (178, 32, 32), cv2.LINE_AA, 4)
    im = Image.fromarray(pic).resize((w // S, h // S), Image.LANCZOS); im.cut = Image.fromarray(np.maximum(own, (gold[..., 0] * 255).astype(np.uint8))).resize((w // S, h // S), Image.LANCZOS)
    return im


def mark(cut, ink, path):
    """The country as a watermark: one ink, its hills and borders as lines."""
    a = np.asarray(cut).astype(np.float32); tone = a[..., :3].mean(2) / 255; o = np.zeros_like(a)
    o[..., :3] = rgb(ink); o[..., 3] = np.clip(1.15 - tone * 1.1, .12, 1) * a[..., 3]
    Image.fromarray(o.astype(np.uint8), 'RGBA').save(path, quality=70, alpha_quality=60, method=6)


def main():
    f = lambda p: base64.b64encode((ROOT / p).read_bytes()).decode()
    css = ''.join(f"@font-face{{font-family:{n};font-weight:200 900;src:url(data:font/woff2;base64,{f(p)})}}" for n, p in (('S', 'node_modules/@fontsource-variable/source-serif-4/files/source-serif-4-latin-wght-normal.woff2'), ('SX', 'node_modules/@fontsource-variable/source-serif-4/files/source-serif-4-latin-ext-wght-normal.woff2'), ('SG', 'node_modules/@fontsource-variable/source-serif-4/files/source-serif-4-greek-wght-normal.woff2'), ('SV', 'node_modules/@fontsource-variable/source-serif-4/files/source-serif-4-vietnamese-wght-normal.woff2'), ('D', 'art/fonts/devanagari.woff2'), ('A', 'art/fonts/arabic.woff2'), ('TH', 'art/fonts/thai.woff2'), ('KH', 'art/fonts/khmer.woff2'), ('SI', 'art/fonts/sinhala.woff2'))) + 'text{font-family:S,SX,SG,SV,D,A,TH,KH,SI,"Noto Serif CJK SC","Noto Serif CJK KR",serif !important}'
    paper = Image.open(ROOT / 'art/jp/original-1.webp').convert('RGBA'); rng = np.random.default_rng(4)
    def grain(a, k=.42):
        h, w = a.shape[:2]; g = np.asarray(Image.fromarray((rng.random((h, w)) * 255).astype('uint8')).filter(ImageFilter.GaussianBlur(.8))).astype(float)
        a[..., :3] *= (1 + (g - g.mean()) / 255 * k)[..., None]; return Image.fromarray(np.clip(a, 0, 255).astype('uint8'), 'RGBA')
    INKS = ['#0f5c56', '#8c2f2a', '#2f5d34', '#8a5a1c', '#1b5c70', '#5a3a6b', '#24457c', '#7a3d55']
    with sync_playwright() as p:
        b = p.chromium.launch(); g = b.new_page(viewport={'width': W, 'height': H}); g2 = b.new_page(viewport={'width': 560, 'height': 500})
        def shot(page, svg):
            page.set_content(f'<style>{css}*{{margin:0}}body{{background:transparent}}svg{{display:block}}</style>{svg}'); page.evaluate('document.fonts.ready'); page.wait_for_timeout(60)
            return np.asarray(Image.open(io.BytesIO(page.screenshot(omit_background=True))).convert('RGBA')).astype(float)
        for iso in pick:
            n = list(ATLAS).index(iso); a = ATLAS[iso]; low = iso.lower(); out = ROOT / 'public/art' / low; out.mkdir(exist_ok=True)
            flag = (ROOT / f'node_modules/flag-icons/flags/4x3/{low}.svg').read_text()
            (ROOT / f'public/art/flags/{low}.svg').write_text(flag); (out / 'flag.svg').write_text((ROOT / f'node_modules/flag-icons/flags/1x1/{low}.svg').read_text())
            bc.FLAG[low] = f'<svg width="90" height="60" viewBox="0 0 640 427" preserveAspectRatio="none"><image href="data:image/svg+xml;base64,{base64.b64encode(flag.encode()).decode()}" width="640" height="480" y="-26"/></svg>'
            name = a['short'].upper(); bc.C[low] = ({'TR': 'TÜRKİYE', 'GR': 'ΕΛΛΑΔΑ'}.get(iso, a['native'].upper()), 'S', name, INKS[n % 8], [name] * 5)
            big = paint(iso, 900, 900, (.05, .07, .05, .07), n); big.resize((720, 720), Image.LANCZOS).save(out / 'colour.webp', quality=66, method=6)
            Image.blend(ImageEnhance.Color(big).enhance(.32), Image.new('RGB', big.size, '#f6ead2'), .62).resize((600, 600)).save(out / 'faded.webp', quality=62, method=6)
            big.crop((230, 230, 670, 670)).resize((220, 220), Image.LANCZOS).save(out / 'scene-1.webp', quality=78, method=6)
            paint(iso, 1026, 380, (.02, .03, .02, .03), n).save(ROOT / f'public/art/expedition/{low}-wide.webp', quality=76, method=6)
            cut = big.convert('RGBA'); cut.putalpha(big.cut); cut = cut.crop(big.cut.getbbox()); cut.thumbnail((480, 320)); mark(cut, INKS[n % 8], ROOT / f'public/art/passport/{low}-mark.webp')
            c = grain(shot(g2, bc.cover(low, uri(paint(iso, 872, 736, (.05, .15, .05, .19), n)))), .3); c.save(ROOT / f'public/art/cover/{low}.webp', quality=76, method=6)
            tall = paint(iso, 660, 870, (.05, .2, .05, .23), n); pale = Image.blend(tall.convert('L').convert('RGB'), Image.new('RGB', tall.size, '#efe6d3'), .55)
            for i in range(-1, 5):
                svg = bc.level(low, max(i, 0), uri(tall if i >= 0 else pale), None, i < 0).replace(f'{name}, {name}', name)
                r = Image.alpha_composite(paper, grain(shot(g, svg))); r.putalpha(paper.getchannel('A'))
                r.resize((448, 904), Image.LANCZOS).save(out / f'stamp-{i + 1}.webp', quality=48, method=6)
                if i >= 0: r.resize((168, 339), Image.LANCZOS).save(out / f'stamp-{i + 1}-small.webp', quality=72, method=6)
            print(iso, sum(x.stat().st_size for x in out.iterdir()) // 1024, 'KB', flush=True)


if __name__ == '__main__':
    main()
