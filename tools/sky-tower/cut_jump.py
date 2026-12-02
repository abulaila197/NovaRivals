"""Cut the 15 Flow jump poses (newapp/characters/jump/<id>.jpg, flat beige background) into
assets/characters/jump/<id>.webp: flood the background from the edges, also clear enclosed background pockets
(between arms and head), soft 2 px edge, trim, 420 px tall. Prints the w/h of each for jump.ts."""
import sys, os, json
import numpy as np
from PIL import Image
from scipy import ndimage

src_dir, dst_dir = sys.argv[1], sys.argv[2]
os.makedirs(dst_dir, exist_ok=True)
sizes = {}
for fn in sorted(os.listdir(src_dir)):
    if not fn.endswith('.jpg'):
        continue
    cid = fn[:-4]
    a = np.asarray(Image.open(os.path.join(src_dir, fn)).convert('RGB')).astype(np.float32)
    h, w, _ = a.shape
    edge = np.concatenate([a[0], a[-1], a[:, 0], a[:, -1]])
    bg = np.median(edge, axis=0)
    d = np.sqrt(((a - bg) ** 2).sum(-1))
    cand = d < 30
    lab, n = ndimage.label(cand)
    border = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))) - {0}
    bgmask = np.isin(lab, list(border))
    # enclosed pockets of the very same beige (tighter colour match), big enough not to be a highlight
    tight = d < 14
    lab2, n2 = ndimage.label(tight & ~bgmask)
    cnt = ndimage.sum(np.ones_like(tight), lab2, index=np.arange(1, n2 + 1))
    # Linky's body is the same cream as the background: only the outside flood for it
    for i, c in enumerate(cnt if cid != 'linky' else [], start=1):
        if c > 900:
            bgmask |= ndimage.binary_dilation(lab2 == i, iterations=1) & cand
    fg = ~bgmask
    fg = ndimage.binary_opening(fg, iterations=1)
    dist = ndimage.distance_transform_edt(fg)
    # 1 px tighter than the line, so no beige fringe shows on any background
    alpha = np.clip((dist - 0.8) / 1.6, 0, 1)
    rgba = np.dstack([a, alpha * 255]).astype(np.uint8)
    im = Image.fromarray(rgba, 'RGBA')
    im = im.crop(im.getbbox())
    H = 420
    im = im.resize((round(im.width * H / im.height), H), Image.LANCZOS)
    im.save(os.path.join(dst_dir, cid + '.webp'), 'WEBP', quality=92, method=6)
    sizes[cid] = [im.width, im.height]
print(json.dumps(sizes))
