"""Halves for every sliceable body (top / bottom, a clean cut), the app's webps, and a
review sheet (/tmp/met/sheet.png)."""
import os, numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter
from scipy import ndimage
O='/tmp/met/out'
INNER={'rock-coral':'#FFD2B8','rock-mint':'#C9F5DE','rock-violet':'#E3D6FF','rock-sky':'#CDEEFF','rock-pink':'#FFE0EE','rock-orange':'#FFE2B8','gold':'#FFF3C4','ice':'#F2FCFF','fire':'#FFE08A','swarm':'#F4D2FF','heart':'#FFD6E0','frenzy':'#FFF6E0','iron-2':'#E6ECF3'}
def hexc(h): return tuple(int(h[i:i+2],16) for i in (1,3,5))
for n,inner in INNER.items():
    im=Image.open(f'{O}/{n}.png'); a=np.asarray(im).astype(np.float32); al=a[...,3]>40
    ys=np.where(al.any(1))[0]; cy=128
    for part in ('top','bot'):
        b=a.copy()
        if part=='top': b[cy:,:,3]=0
        else: b[:cy,:,3]=0
        # a clean cut: no cut-face band (Yazan 2026-12-06)
        img=Image.fromarray(b.astype(np.uint8),'RGBA')
        img.save(f'{O}/{n}-{part}.png')
# the app's webps
import glob
DST=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../assets/images/slash')
names={'rock-coral','rock-mint','rock-violet','rock-sky','rock-pink','rock-orange','gold','ice','fire','swarm','frenzy','heart','mine','core','iron-0','iron-1','iron-2'}
for f in glob.glob(f'{O}/*.png'):
    n=os.path.basename(f)[:-4]
    base=n.rsplit('-',1)[0] if n.endswith(('-top','-bot')) else n
    if base not in names: continue
    if base=='iron-2': n=n.replace('iron-2-','iron-')
    Image.open(f).save(os.path.join(DST,n+'.webp'),'WEBP',quality=88,method=6)
# preview sheet
font=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',20)
rows=[('Rocks (6 shapes)',['rock-coral','rock-mint','rock-violet','rock-sky','rock-pink','rock-orange']),
      ('Specials',['gold','ice','fire','swarm','heart','frenzy']),
      ('Iron (3 hits), mine, Star Core',['iron-0','iron-1','iron-2','mine','core'])]
cw,ch=230,330; W=cw*6+40
sheet=Image.new('RGB',(W,len(rows)*(ch+50)+20),'#F3E5CC'); d=ImageDraw.Draw(sheet)
y=20
for title,names in rows:
    d.text((20,y),title,fill='#3A2418',font=font); y+=36
    for i,n in enumerate(names):
        x=20+i*cw
        d.rounded_rectangle((x,y,x+cw-10,y+ch-10),radius=16,fill='#FBF3E4')
        whole=Image.open(f'{O}/{n}.png').resize((150,150),Image.LANCZOS)
        sheet.paste(whole,(x+40,y+8),whole)
        if os.path.exists(f'{O}/{n}-top.png'):
            t=Image.open(f'{O}/{n}-top.png').resize((120,120),Image.LANCZOS).rotate(12,resample=Image.BICUBIC)
            b=Image.open(f'{O}/{n}-bot.png').resize((120,120),Image.LANCZOS).rotate(-10,resample=Image.BICUBIC)
            sheet.paste(t,(x+8,y+160),t); sheet.paste(b,(x+95,y+185),b)
        d.text((x+10,y+ch-36),n,fill='#7a5a3f',font=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',15))
    y+=ch+14
sheet.save('/tmp/met/sheet.png')
