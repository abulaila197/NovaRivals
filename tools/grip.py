import numpy as np
from PIL import Image
def handle_info(w):
    """find the grip: the longest run of narrow rows in the lower part of the weapon"""
    A=np.array(w)[...,3]>128; H=A.shape[0]
    wid=np.array([ (np.ptp(np.nonzero(r)[0])+1) if r.any() else 0 for r in A])
    lo=int(H*0.5); seg=wid[lo:]; nz=seg[seg>0]
    mn=np.percentile(nz,10) if len(nz) else 1
    ok=(seg>0)&(seg<=mn*1.35)
    best=(0,0);cur=None
    for i,v in enumerate(ok):
        if v and cur is None: cur=i
        if (not v or i==len(ok)-1) and cur is not None:
            end=i if not v else i+1
            if end-cur>best[1]-best[0]: best=(cur,end)
            cur=None
    t,b=best[0]+lo,best[1]+lo
    xs=np.nonzero(A[t:b].any(0))[0]
    cx=np.median([ (np.nonzero(r)[0].min()+np.nonzero(r)[0].max())/2 for r in A[t:b] if r.any()])
    return t,b,cx,float(np.median(wid[t:b]))
def slim(w,t,b,cx,width,target):
    """squeeze the grip rows (and everything below) sideways so the grip is `target` wide"""
    if width<=target: return w
    f=target/width; a=np.array(w); H,W=a.shape[:2]
    out=a.copy()
    # blend the squeeze in over a few rows above the grip so there is no step
    ramp=max(4,int((b-t)*0.15))
    xs=np.arange(W)
    for y in range(max(0,t-ramp),H):
        k=1 if y>=t else (y-(t-ramp))/ramp
        ff=1-(1-f)*k
        src=cx+(xs-cx)/ff
        for c in range(4):
            out[y,:,c]=np.interp(src,xs,a[y,:,c].astype(float),left=0,right=0)
    return Image.fromarray(out.astype(np.uint8))
