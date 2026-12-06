"""Meteor Slash bodies from Yazan's Flow art (2026-12-06): cut each picture out of its white background (keep the
biggest shape: sticker edges, loose sparkles and pebbles go), trim, fit the body in 210 px of a 256 px square.
Then run flow_halves.py, which also writes the webps into assets/images/slash."""
import sys, os, numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage
SRC='/mnt/project-files/newapp/art/meteors'; OUT='/tmp/met/out'; os.makedirs(OUT, exist_ok=True)
def mask_of(a):
    lum=a.mean(-1); sat=a.max(-1)-a.min(-1)
    return ~((lum>232)&(sat<26))
def comps(fg):
    lab,n=ndimage.label(fg); sizes=ndimage.sum(fg,lab,range(1,n+1)); return lab,sizes
def finish(a, m, name):
    m=ndimage.binary_fill_holes(m)
    m=ndimage.binary_opening(m, iterations=1)
    dist=ndimage.distance_transform_edt(m); alpha=np.clip(dist/1.5,0,1)
    ys,xs=np.where(m); y0,y1,x0,x1=ys.min(),ys.max()+1,xs.min(),xs.max()+1
    rgba=np.dstack([a,alpha*255]).astype(np.uint8)[y0:y1,x0:x1]
    im=Image.fromarray(rgba,'RGBA'); w,h=im.size; s=max(w,h)
    sq=Image.new('RGBA',(s,s),(0,0,0,0)); sq.paste(im,((s-w)//2,(s-h)//2))
    sq=sq.resize((210,210),Image.LANCZOS); out=Image.new('RGBA',(256,256),(0,0,0,0)); out.paste(sq,(23,23))
    out.save(f'{OUT}/{name}.png'); return out
def body(file, name):
    a=np.asarray(Image.open(f'{SRC}/{file}').convert('RGB')).astype(np.float32)
    fg=mask_of(a); lab,sizes=comps(fg); k=np.argmax(sizes)+1
    return finish(a, lab==k, name)
for f,n in [('coral-round.jpg','rock-coral'),('mint-moon.jpg','rock-mint'),('violet-cluster.jpg','rock-violet'),('sky-shard.jpg','rock-sky'),('pink-disc.jpg','rock-pink'),('orange-double.jpg','rock-orange'),
            ('gold.jpg','gold'),('ice.jpg','ice'),('fire.jpg','fire'),('swarm.jpg','swarm'),('heart.jpg','heart'),('mine.jpg','mine'),('core.jpg','core'),('frenzy.jpg','frenzy')]:
    body(f,n)
# iron: three largest components, left to right
a=np.asarray(Image.open(f'{SRC}/iron-3.jpg').convert('RGB')).astype(np.float32)
fg=mask_of(a); fg=ndimage.binary_closing(fg,iterations=3); lab,sizes=comps(fg)
top=np.argsort(sizes)[::-1][:3]+1
top=sorted(top,key=lambda k: np.where(lab==k)[1].mean())
for i,k in enumerate(top): finish(a, lab==k, f'iron-{i}')
print(sorted(os.listdir(OUT)))
