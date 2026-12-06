"""Crystal Rush Flow art -> assets/images/crystal (Yazan approved 2026-12-06, round 3).

Sources in tools/crystal-rush/flow/: the Flow gems, Supernova, crates, ice frames (+ their window masks), goo,
wormholes and the countdown rock; g{c}-{rh,rv,meteor,drone}.png = the OLD special marks drawn on the Flow gems
(sprites.html functions with gem() = the Flow picture).

Every piece sprite is a full cell (the screen draws it at cell size), so the sizes live here:
- crystals and everything on them ~0.6 of the cell (the "drone gem" size Yazan picked)
- frames, pods, crates, goo, wormholes keep the cell size
Ice (3 layers): ice0 = not hit (clean thin frame, crystal only a grey shape), ice1 = hit once (icicles, faint colour),
ice2 = hit twice (cracked, nearly clear); the next hit frees the crystal. g{c}-f{n} = the crystal under frame n.

Run: python3 tools/crystal-rush/flow_bake.py
"""
import os
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
F = os.path.join(HERE, 'flow') + '/'
OUT = os.path.join(HERE, '../../assets/images/crystal') + '/'
S = 160
GEMS = ['red', 'orange', 'gold', 'green', 'blue', 'purple']


def L(p): return Image.open(F + p).convert('RGBA')


def fit(im, w, h=None):
    h = h or w
    im = im.copy()
    k = min(w / im.width, h / im.height)
    return im.resize((max(1, round(im.width * k)), max(1, round(im.height * k))), Image.LANCZOS)


def scale_w(im, w): return im.resize((round(w), max(1, round(im.height * w / im.width))), Image.LANCZOS)


def canvas(): return Image.new('RGBA', (S, S), (0, 0, 0, 0))


def paste_c(base, im, cx, cy): base.alpha_composite(im, (round(cx - im.width / 2), round(cy - im.height / 2)))


def keyed(frame, win, rgba):
    f = np.array(frame).copy()
    w = np.array(win.convert('L').resize(frame.size, Image.NEAREST)) > 128
    f[w] = rgba
    return Image.fromarray(f, 'RGBA')


def save(im, name, q=92):
    im.save(OUT + name + '.webp', 'WEBP', quality=q, alpha_quality=100, method=6)


def gem(g, s=.86): return fit(L(GEMS[g] + '.png'), S * s * .70)


C = S / 2
# plain crystals
for g in range(6):
    im = canvas(); paste_c(im, gem(g), C, C); save(im, f'g{g}')
# specials: old marks on the Flow crystals (display scale per kind, so the crystal itself is ~0.6 of the cell)
for g in range(6):
    for k, s in (('rh', .81), ('rv', .81), ('meteor', .94), ('drone', 1.0)):
        im = canvas(); paste_c(im, fit(L(f'g{g}-{k}.png'), S * s), C, C); save(im, f'g{g}-{k}')
# Supernova (no face)
im = canvas(); paste_c(im, fit(L('nova3.png'), S * .64), C, C); save(im, 'nova')
# frozen crystals: frost by frame (0 = not hit: grey shape only, 1 = faint colour, 2 = nearly clear)
FROST = {0: (1.0, .55, True), 1: (.55, .30, False), 2: (.12, .12, False)}
for g in range(6):
    for n, (desat, light, blur) in FROST.items():
        a = np.array(gem(g)).astype(float)
        grey = a[:, :, :3].mean(2, keepdims=True)
        a[:, :, :3] = a[:, :, :3] * (1 - desat) + grey * desat
        a[:, :, :3] = a[:, :, :3] * (1 - light) + np.array([215, 235, 250]) * light
        gm = Image.fromarray(a.clip(0, 255).astype('uint8'), 'RGBA')
        if blur: gm = gm.filter(ImageFilter.GaussianBlur(S * .012))
        im = canvas(); paste_c(im, gm, C, C); save(im, f'g{g}-f{n}')
# ice frames over the crystal (window see-through, less frosted each hit)
for n, winA in ((0, 150), (1, 95), (2, 45)):
    fr = keyed(L(f'ice3_{n}.png'), Image.open(F + f'ice3_{n}-win.png'), (205, 235, 255, winA))
    fr = scale_w(fr, S * .96)
    im = canvas(); im.alpha_composite(fr, (round(C - fr.width / 2), round(S * .02))); save(im, f'ice{n}')
# rescue pod: the disc behind the face, and the frame with a clear window in front of it
fr = scale_w(keyed(L('ice3_3.png'), Image.open(F + 'ice3_3-win.png'), (0, 0, 0, 0)), S * .96)
im = canvas(); paste_c(im, fr, C, C); save(im, 'pod-glass')
disc = Image.new('RGBA', (round(fr.width * .7),) * 2, (0, 0, 0, 0))
ImageDraw.Draw(disc).ellipse((0, 0, disc.width - 1, disc.height - 1), fill=(232, 244, 252, 255))
im = canvas(); paste_c(im, disc, C, C); save(im, 'pod')
# crates (3 layers)
for i in (1, 2, 3):
    im = canvas(); paste_c(im, fit(L(f'crate{i}b.png'), S * .96), C, C); save(im, f'crate{i}')
# space goo (full cell) and the small blob it sends when it spreads
im = canvas(); paste_c(im, fit(L('goo_f.png'), S * .98), C, C); save(im, 'goo')
im = canvas(); paste_c(im, fit(L('goo_s.png'), S * .6), C, C); save(im, 'goo-s')
# wormholes (in = purple, out = teal), on the floor under the piece
for k in ('in', 'out'):
    im = canvas(); paste_c(im, fit(L(f'worm_{k}.png'), S * .96), C, C); save(im, f'worm-{k}')
# countdown meteor (the number badge is drawn on screen)
im = canvas(); paste_c(im, fit(L('count.png'), S * .7), C, C); save(im, 'count')
print('ok')
