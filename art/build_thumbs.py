"""Small copies of every cover, for lists: public/art/cover/<iso>-small.webp. Run after any cover changes."""
from pathlib import Path
from PIL import Image
for f in (Path(__file__).parent.parent / 'public/art/cover').glob('??.webp'):
    Image.open(f).resize((200, 179), Image.LANCZOS).save(f.with_name(f.stem + '-small.webp'), quality=72, method=6)
