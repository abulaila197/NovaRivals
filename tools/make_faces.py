import sys,os,numpy as np
from PIL import Image,ImageFilter
from scipy import ndimage
D=sys.argv[1];out=[]
TOL={"linky":75}
names=sorted(f[:-5] for f in os.listdir('assets/characters/stamps') if f.endswith('.webp'))
for n in names:
    im=np.array(Image.open(f'assets/characters/stamps/{n}.webp').convert('RGBA')).astype(int)
    H,W=im.shape[:2];A=im[:,:,3]
    ys,xs=np.where(A>128);cy,cx=(ys.min()+ys.max())/2,(xs.min()+xs.max())/2;R=(ys.max()-ys.min()+xs.max()-xs.min())/4
    yy,xx=np.mgrid[:H,:W];rr=np.hypot(yy-cy,xx-cx)
    # find ring: brown dark band; sample along angles; inner edge = after last dark-brown pixel walking inward from R
    lum=im[:,:,:3].mean(2)
    # bg colour = median of annulus 0.80-0.84R in the top half (usually background)
    ring_in=None
    for f in np.arange(0.97,0.70,-0.005):
        band=(abs(rr-f*R)<1.0)&(yy<cy)
        if np.median(lum[band])>150 and np.std(im[band][:,:3],0).mean()<25: ring_in=f;break
    if ring_in is None: ring_in=0.89
    ri=ring_in*R
    zone=(rr>0.70*R)&(rr<ri-4)
    px=im[zone][:,:3];q=(px//12)
    keys,cnt=np.unique(q[:,0]*10000+q[:,1]*100+q[:,2],return_counts=True)
    top=keys[np.argmax(cnt)];sel=(q[:,0]*10000+q[:,1]*100+q[:,2])==top
    bg=np.median(px[sel],0)
    ann=(abs(rr-(ri-4))<2.5)
    d=np.sqrt(((im[:,:,:3]-bg)**2).sum(2))
    cand=(d<TOL.get(n,38))&(rr<ri)
    seed=zone&cand
    lab,_=ndimage.label(cand)
    ids=np.unique(lab[seed]);ids=ids[ids>0]
    bgm=np.isin(lab,ids)|(rr>=ri-6)
    keep=~bgm
    lab2,k=ndimage.label(keep)
    if k>1:
        sz=ndimage.sum(keep,lab2,range(1,k+1));keep=lab2==1+int(np.argmax(sz))
    keep=ndimage.binary_fill_holes(keep)
    a=Image.fromarray((keep*255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(0.7))
    face=Image.fromarray(im.astype(np.uint8));face.putalpha(a)
    bb=face.getbbox();c=face.crop(bb);side=max(c.size);T=int(side*1.14)
    cv=Image.new('RGBA',(T,T));cv.paste(c,((T-c.size[0])//2,(T-c.size[1])//2),c);cv=cv.resize((256,256),Image.LANCZOS)
    al=cv.split()[-1].point(lambda v:255 if v>60 else 0)
    ol=al.filter(ImageFilter.MaxFilter(7)).filter(ImageFilter.GaussianBlur(.8))
    halo=al.filter(ImageFilter.MaxFilter(13)).filter(ImageFilter.GaussianBlur(4)).point(lambda v:int(v*.45))
    base=Image.new('RGBA',(256,256));wh=Image.new('RGBA',(256,256),(255,255,255,255))
    base.paste(wh,(0,0),halo);base.paste(wh,(0,0),ol);base.alpha_composite(cv)
    base.save(f'{D}/{n}.png');out.append(base);print(n,round(ring_in,3),bg.astype(int))
sh=Image.new('RGB',(130*len(out),140),(62,183,176))
for i,b in enumerate(out):
    t=b.resize((124,124),Image.LANCZOS);sh.paste(t,(i*130+3,8),t)
sh.save(f'{D}/sheet.jpg')
