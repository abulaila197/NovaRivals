"""Measures where each jump pose's feet are (lowest 6 % of the picture) -> src/features/sky/feet.ts values.
Run from the repo root: python3 tools/sky-tower/feet.py"""
from PIL import Image
import numpy as np, glob, os
for f in sorted(glob.glob('assets/characters/jump/*.webp')):
    a = np.array(Image.open(f).convert('RGBA'))[:, :, 3] > 40
    h, w = a.shape
    bot = np.where(a.any(1))[0].max()
    xs = np.where(a[bot - int(h * 0.06):bot + 1].any(0))[0]
    s = 70 / 420
    print(f"  {os.path.basename(f)[:-5]}: [{(xs.min() - w / 2) * s:.1f}, {(xs.max() - w / 2) * s:.1f}],")
