"""Small copies of every album photo (2026-12-05, phone lag in Albums):
- thumb/<id>.webp  270 px wide: album tiles, card holder strip and the board/pieces drawn on screen
- blur/<id>.webp   the locked-tile look, blurred ONCE here instead of on the phone every time the page opens
Run after adding photos:  python3 tools/album_thumbs.py
"""
import glob, os
from PIL import Image, ImageFilter

for src in sorted(glob.glob('assets/albums/*/*.webp')):
    d, name = os.path.split(src)
    im = Image.open(src).convert('RGB')
    w, h = im.size
    for sub in ('thumb', 'blur'):
        os.makedirs(os.path.join(d, sub), exist_ok=True)
    t = im.resize((270, round(270 * h / w)), Image.LANCZOS)
    t.save(os.path.join(d, 'thumb', name), 'WEBP', quality=86, method=6)
    b = im.resize((96, round(96 * h / w)), Image.LANCZOS).filter(ImageFilter.GaussianBlur(4))
    b.save(os.path.join(d, 'blur', name), 'WEBP', quality=80, method=6)
print('done')
