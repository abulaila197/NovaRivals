import numpy as np
from scipy.signal import lfilter, butter
SR=44100; rng=np.random.default_rng(21)
def T(d): return np.arange(int(d*SR))/SR
def nf(m): return 440*2**((m-69)/12)
def N(d): return rng.standard_normal(int(d*SR))
def bp(x,lo,hi): b,a=butter(2,[lo/(SR/2),min(hi,SR/2-100)/(SR/2)],'band'); return lfilter(b,a,x)
def lp(x,hi): b,a=butter(2,hi/(SR/2)); return lfilter(b,a,x)
def hp(x,lo): b,a=butter(2,lo/(SR/2),'high'); return lfilter(b,a,x)
def osc(f,t,kind='sin'):
    ph=2*np.pi*np.cumsum(np.broadcast_to(f,t.shape))/SR
    if kind=='sin': return np.sin(ph)
    if kind=='sq': return np.sign(np.sin(ph))
    if kind=='saw': return 2*((ph/(2*np.pi))%1)-1
    if kind=='tri': return 2*np.abs(2*((ph/(2*np.pi))%1)-1)-1
def env(t,a,d): return np.minimum(1,t/max(a,1e-4))*np.exp(-np.maximum(0,t-a)*d)
def fade(x,i=0.01,o=0.05):
    n=len(x); a=int(i*SR); b=int(o*SR)
    if a: x[:a]*=np.linspace(0,1,a)
    if b: x[-b:]*=np.linspace(1,0,b)
    return x
def mix(*parts):
    L=max(int(at*SR)+len(x) for at,x in parts); out=np.zeros(L)
    for at,x in parts: i=int(at*SR); out[i:i+len(x)]+=x
    return out
def norm(x,peak=0.8): m=np.max(np.abs(x)); return x/m*peak if m>0 else x
def tone(m,d,dec=6,kind='sin',h=(1,)):
    t=T(d); return sum(osc(nf(m)*k,t,kind)/k for k in h)*env(t,0.005,dec)
def chime(m,d=1.2,dec=3.5): t=T(d); f=nf(m); return (np.sin(2*np.pi*f*t)+0.35*np.sin(2*np.pi*2.0*f*t)*np.exp(-t*6)+0.15*np.sin(2*np.pi*3.01*f*t)*np.exp(-t*9))*env(t,0.003,dec)
def arp(ms,step,fn): return mix(*[(i*step,fn(m)) for i,m in enumerate(ms)])
