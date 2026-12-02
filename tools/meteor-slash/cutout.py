"""Cut a Flow icon out of its flat beige background (flood from the edges by colour distance), drop the ground
shadow (Yazan rule: no ground shadows), trim, pad to a square and save as a 256 px lossless-ish webp."""
import sys
import numpy as np
from PIL import Image
from scipy import ndimage

src, dst = sys.argv[1], sys.argv[2]
tol = float(sys.argv[3]) if len(sys.argv) > 3 else 38
im = Image.open(src).convert('RGB')
a = np.asarray(im).astype(np.float32)
h, w, _ = a.shape
edge = np.concatenate([a[0], a[-1], a[:, 0], a[:, -1]])
bg = np.median(edge, axis=0)
d = np.sqrt(((a - bg) ** 2).sum(-1))
# shadow: a darker, low-saturation version of the background
lum = a.mean(-1)
bgl = bg.mean()
sat = a.max(-1) - a.min(-1)
bgsat = bg.max() - bg.min()
shadowish = (lum < bgl) & (lum > bgl * 0.55) & (np.abs(sat - bgsat * (lum / bgl)) < 22)
cand = (d < tol) | shadowish
lab, _ = ndimage.label(cand)
border = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))) - {0}
bgmask = np.isin(lab, list(border))
# also remove shadow blobs that do not touch the border but sit below the object (the ground ellipse)
lab2, n2 = ndimage.label(shadowish & ~bgmask)
for i in range(1, n2 + 1):
    m = lab2 == i
    if m.sum() > 400:
        ys = np.where(m)[0]
        if ys.mean() > h * 0.75:
            bgmask |= m
fg = ~bgmask
fg = ndimage.binary_fill_holes(fg)
# soft edge: distance based alpha over 2 px
dist = ndimage.distance_transform_edt(fg)
alpha = np.clip(dist / 2.0, 0, 1)
rgba = np.dstack([a, alpha * 255]).astype(np.uint8)
out = Image.fromarray(rgba, 'RGBA')
bb = out.getbbox()
out = out.crop(bb)
s = max(out.size)
pad = int(s * 0.04)
sq = Image.new('RGBA', (s + 2 * pad, s + 2 * pad), (0, 0, 0, 0))
sq.paste(out, ((s + 2 * pad - out.width) // 2, (s + 2 * pad - out.height) // 2))
sq.resize((256, 256), Image.LANCZOS).save(dst, 'WEBP', quality=90, method=6)
print(dst, bb)
