"""Bake a soft drop shadow into a transparent PNG (RN has no cross-platform drop-shadow filter).
usage: bake_shadow.py in.png out.png render_width_dp dy_dp blur_dp alpha pad_dp
Prints the padding in source px so the layout can compensate."""
import sys
from PIL import Image, ImageFilter
src, out, rw, dy, blur, alpha, pad = sys.argv[1], sys.argv[2], *map(float, sys.argv[3:])
im = Image.open(src).convert('RGBA')
f = im.width / rw
P = round(pad * f)
W, H = im.width + 2 * P, im.height + 2 * P
a = im.split()[3].point(lambda v: int(v * alpha))
sh = Image.new('RGBA', (W, H), (90, 52, 32, 0))
mask = Image.new('L', (W, H), 0)
mask.paste(a, (P, P + round(dy * f)))
mask = mask.filter(ImageFilter.GaussianBlur(blur / 2 * f))
sh.putalpha(mask)
canvas = Image.alpha_composite(sh, Image.new('RGBA', (W, H)))
layer = Image.new('RGBA', (W, H)); layer.paste(im, (P, P))
canvas = Image.alpha_composite(canvas, layer)
canvas.save(out, optimize=True)
print(P, W, H)
