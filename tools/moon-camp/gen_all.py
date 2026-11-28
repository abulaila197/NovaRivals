import random,json,sys,time
from multiprocessing import Pool
from gen import make
COUNT={5:50,6:80,7:100,8:110,9:90,10:70}
def canon(reg):
    n=len(reg);best=None
    def tf(k):
        g=[row[:] for row in reg]
        for _ in range(k%4): g=[list(r) for r in zip(*g[::-1])]
        if k>=4: g=[r[::-1] for r in g]
        return g
    for k in range(8):
        g=tf(k);m={};out=[]
        for r in g:
            for v in r:
                if v not in m:m[v]=len(m)
                out.append(m[v])
        t=tuple(out)
        if best is None or t<best:best=t
    return best
def job(a):
    n,seed=a;rnd=random.Random(seed)
    while True:
        x=make(n,rnd)
        if x:return n,seed,x[0],x[1]
if __name__=='__main__':
    tasks=[]
    for n,c in COUNT.items():
        for i in range(int(c*1.15)+3):tasks.append((n,n*100000+i))
    tasks.sort(key=lambda t:-t[0])
    t=time.time();res=[]
    with Pool(int(sys.argv[1])) as p:
        for r in p.imap_unordered(job,tasks):
            res.append(r)
            if len(res)%50==0:print(len(res),'%.0fs'%(time.time()-t),flush=True)
    seen=set();byn={n:[] for n in COUNT}
    for n,seed,reg,sol in sorted(res,key=lambda r:r[1]):
        k=canon(reg)
        if k in seen:continue
        seen.add(k);byn[n].append({'n':n,'reg':reg,'sol':sol})
    for n in COUNT:print(n,len(byn[n]),'unique')
    json.dump(byn,open('pool.json','w'))
