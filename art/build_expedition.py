"""The Daily Five (sample version): the wide postcard cut from the owner's Home mockup, the game pictures,
and five painted places without their frames. Replace with clean paintings when the owner sends them.
    python3 art/build_expedition.py"""
from PIL import Image

OUT = 'public/art/expedition'
m = Image.open('art/expedition/home-mockup.png').convert('RGB')
wide = m.crop((33, 183, 991, 476)).resize((1437, 440), Image.LANCZOS)
wide.save(f'{OUT}/jp-wide.webp', quality=82)
# The five game pictures: the owner's drawings on white, cut close
for name in ('rare', 'pinpoint', 'where', 'table', 'time'):
    g = Image.open(f'art/expedition/{name}.webp').convert('RGB'); b = Image.eval(g.convert('L'), lambda v: 255 if v < 244 else 0).getbbox()
    g = g.crop((b[0] - 12, b[1] - 12, b[2] + 12, b[3] + 12)); g.thumbnail((480, 360), Image.LANCZOS); g.save(f'{OUT}/{name}.webp', quality=86)
for n in range(1, 6):
    p = Image.open(f'art/jp/original-{n}.webp').convert('RGB')
    p.crop((50, 172, 510, 968)).save(f'{OUT}/jp-{n}.webp', quality=80)

# Where in the World?: the owner's paintings, five for every country that has them
for iso in ('in', 'it', 'br', 'mx', 'eg'):
    for n in range(1, 6):
        p = Image.open(f'art/{iso}/{n}.webp').convert('RGB')
        p.crop((62, 220, 962, 1266)).resize((520, 604), Image.LANCZOS).save(f'{OUT}/{iso}-{n}.webp', quality=80)
# The wide postcard of every other country, from its first painting: (picture, top of the band)
for iso, (src, top) in {'in': ('art/in/1.webp', .31), 'it': ('art/it/1.webp', .30), 'eg': ('art/eg/1.webp', .30), 'br': ('art/br/1.webp', .262), 'mx': ('art/mx/1.webp', .335)}.items():
    p = Image.open(src).convert('RGB'); p = p.crop((p.width // 40, 0, p.width - p.width // 40, p.height)); w, h = p.size; b = round(w / 2.7); y = min(h - b, round(h * top))
    p.crop((0, y, w, y + b)).save(f'{OUT}/{iso}-wide.webp', quality=82)
