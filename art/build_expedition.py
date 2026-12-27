"""The Daily Five (sample version): the wide postcard and the seven game pictures, cut from the owner's Home mockup,
and five painted places without their frames. Replace with clean paintings when the owner sends them.
    python3 art/build_expedition.py"""
from PIL import Image

OUT = 'public/art/expedition'
m = Image.open('art/expedition/home-mockup.png').convert('RGB')
wide = m.crop((33, 183, 991, 476)).resize((1437, 440), Image.LANCZOS)
wide.save(f'{OUT}/jp-wide.webp', quality=82)
GAMES = {'rare': (32, 881, 298, 1025), 'where': (528, 879, 782, 1025), 'pinpoint': (36, 1043, 292, 1152), 'borderless': (522, 1040, 790, 1152),
         'table': (44, 1164, 288, 1293), 'translation': (524, 1167, 756, 1293), 'time': (34, 1309, 382, 1432)}
for name, box in GAMES.items():
    g = m.crop(box)
    # lift the paper to white, so the picture can be printed on any card
    r = [Image.eval(c, lambda v, p=p: min(255, int(v * 255 / p))) for c, p in zip(g.split(), (247, 241, 229))]
    Image.merge('RGB', r).resize((g.width * 3 // 2, g.height * 3 // 2), Image.LANCZOS).save(f'{OUT}/{name}.webp', quality=82)
for n in range(1, 6):
    p = Image.open(f'art/jp/original-{n}.webp').convert('RGB')
    p.crop((50, 172, 510, 968)).save(f'{OUT}/jp-{n}.webp', quality=80)
