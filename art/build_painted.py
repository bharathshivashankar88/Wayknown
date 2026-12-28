"""Countries of the atlas that have paintings: their cover, level stamps, map in squares and postcard come from those instead.
Save the paintings as art/<iso>/1.webp to 5.webp (1024 by 1536) and name the places in art/places.json, in that order;
a level without a painting yet borrows the first. Then: python3 art/build_painted.py [ISO ...], build_landmarks.py, build_thumbs.py."""
import base64, io, json, sys
import numpy as np
from PIL import Image, ImageEnhance, ImageFilter
from playwright.sync_api import sync_playwright
import build_covers as bc
from build_stamps import ROOT, uri, W, H

ATLAS = json.load(open(ROOT / 'art/atlas.json')); PLACES = json.load(open(ROOT / 'art/places.json'))
INKS = ['#0f5c56', '#8c2f2a', '#2f5d34', '#8a5a1c', '#1b5c70', '#5a3a6b', '#24457c', '#7a3d55']
# where the landscape cover picture (864 tall) and the wide postcard (361 tall) begin on the first painting
TOP = {'FR': (383, 640), 'ES': (291, 480), 'TH': (289, 520), 'AU': (349, 600), 'GB': (351, 600), 'TR': (498, 580), 'GR': (431, 560), 'AE': (335, 560), 'US': (349, 425), 'CN': (470, 620), 'VN': (307, 520),
       'CH': (250, 420), 'PT': (508, 640), 'SG': (393, 420), 'ID': (345, 520), 'MA': (326, 560), 'DE': (297, 500), 'PE': (307, 520), 'NL': (211, 420), 'JO': (374, 390),
       'KR': (460, 620), 'NP': (360, 500), 'LK': (340, 500), 'NZ': (380, 500), 'ZA': (380, 520), 'KE': (420, 680), 'TZ': (400, 580), 'IS': (380, 560), 'NO': (380, 480), 'CA': (330, 440), 'AT': (420, 700), 'IE': (420, 520), 'CZ': (420, 740), 'HR': (400, 620), 'HU': (330, 590), 'PL': (430, 620), 'SE': (370, 690), 'FI': (420, 680), 'MY': (420, 640), 'PH': (380, 700), 'KH': (370, 640), 'AR': (360, 640), 'CL': (340, 470), 'CO': (400, 560), 'CU': (330, 560), 'CR': (360, 500)}
f = lambda p: base64.b64encode((ROOT / p).read_bytes()).decode()
serif = lambda x: f'node_modules/@fontsource-variable/source-serif-4/files/source-serif-4-{x}-wght-normal.woff2'
css = ''.join(f"@font-face{{font-family:{n};font-weight:200 900;src:url(data:font/woff2;base64,{f(p)})}}" for n, p in (('S', serif('latin')), ('SX', serif('latin-ext')), ('SG', serif('greek')), ('SV', serif('vietnamese')), ('A', 'art/fonts/arabic.woff2'), ('TH', 'art/fonts/thai.woff2'))) + 'text{font-family:S,SX,SG,SV,A,TH,"Noto Serif CJK SC","Noto Serif CJK KR",serif !important}'
paper = Image.open(ROOT / 'art/jp/original-1.webp').convert('RGBA'); rng = np.random.default_rng(4)


def grain(a, k=.42):
    h, w = a.shape[:2]; g = np.asarray(Image.fromarray((rng.random((h, w)) * 255).astype('uint8')).filter(ImageFilter.GaussianBlur(.8))).astype(float)
    a[..., :3] *= (1 + (g - g.mean()) / 255 * k)[..., None]; return Image.fromarray(np.clip(a, 0, 255).astype('uint8'), 'RGBA')


with sync_playwright() as p:
    b = p.chromium.launch(); g = b.new_page(viewport={'width': W, 'height': H}); g2 = b.new_page(viewport={'width': 560, 'height': 500}, device_scale_factor=1.25)
    def shot(page, svg):
        page.set_content(f'<style>{css}*{{margin:0}}body{{background:transparent}}svg{{display:block}}</style>{svg}'); page.evaluate('document.fonts.ready'); page.wait_for_timeout(60)
        return np.asarray(Image.open(io.BytesIO(page.screenshot(omit_background=True))).convert('RGBA')).astype(float)
    for iso in sys.argv[1:] or PLACES:
        n = list(ATLAS).index(iso); a = ATLAS[iso]; low = iso.lower(); out = ROOT / 'public/art' / low; out.mkdir(exist_ok=True); names = PLACES[iso]
        flag = (ROOT / f'public/art/flags/{low}.svg').read_text()
        bc.FLAG[low] = f'<svg width="90" height="60" viewBox="0 0 640 427" preserveAspectRatio="none"><image href="data:image/svg+xml;base64,{base64.b64encode(flag.encode()).decode()}" width="640" height="480" y="-26"/></svg>'
        name = a['short'].upper(); bc.C[low] = ({'TR': 'TÜRKİYE', 'GR': 'ΕΛΛΑΔΑ'}.get(iso, a['native'].upper()), 'S', name, INKS[n % 8], [(names[k] if k < len(names) else names[0]).upper() for k in range(5)])
        full = [Image.open(ROOT / f'art/{low}/{k + 1}.webp').convert('RGB') for k in range(len(names))]
        big = full[0].crop((0, 215, 1024, 1416)).resize((900, 1056), Image.LANCZOS); big.save(out / 'colour.webp', quality=74, method=6)
        Image.blend(ImageEnhance.Color(big).enhance(.32), Image.new('RGB', big.size, '#f6ead2'), .62).resize((720, 845)).save(out / 'faded.webp', quality=64, method=6)
        for k, x in enumerate(full, 1): x.crop((100, 370, 924, 1194)).resize((220, 220), Image.LANCZOS).save(out / f'scene-{k}.webp', quality=80, method=6)
        full[0].crop((25, TOP[iso][1], 999, TOP[iso][1] + 361)).save(ROOT / f'public/art/expedition/{low}-wide.webp', quality=78, method=6)
        front = full[0].crop((0, TOP[iso][0], 1024, TOP[iso][0] + 864))
        grain(shot(g2, bc.cover(low, uri(front))), .3).save(ROOT / f'public/art/cover/{low}.webp', quality=80, method=6)
        pics = [(full[k] if k < len(full) else full[0]).crop((0, 93, 1024, 1443)).resize((660, 870), Image.LANCZOS) for k in range(5)]
        pale = Image.blend(pics[0].convert('L').convert('RGB'), Image.new('RGB', pics[0].size, '#efe6d3'), .55)
        for i in range(-1, 5):
            r = Image.alpha_composite(paper, grain(shot(g, bc.level(low, max(i, 0), uri(pics[max(i, 0)] if i >= 0 else pale), None, i < 0)))); r.putalpha(paper.getchannel('A'))
            r.resize((448, 904), Image.LANCZOS).save(out / f'stamp-{i + 1}.webp', quality=66, method=6)
            if i >= 0: r.resize((168, 339), Image.LANCZOS).save(out / f'stamp-{i + 1}-small.webp', quality=76, method=6)
        print(iso, sum(x.stat().st_size for x in out.iterdir()) // 1024, 'KB', flush=True)
