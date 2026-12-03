# independent verify + mixed order
import json,random,itertools
from gen_all import canon,COUNT
pool=json.load(open('pool.json'))
def count_sols(n,reg):
    # independent column-major solver over cell sets, counts up to 2
    cnt=0
    def rec(c,used_rows,used_regs,prev):
        nonlocal cnt
        if cnt>1:return
        if c==n:cnt+=1;return
        for r in range(n):
            if used_rows>>r&1:continue
            if prev is not None and abs(r-prev)<=1:continue
            g=reg[r][c]
            if used_regs>>g&1:continue
            rec(c+1,used_rows|1<<r,used_regs|1<<g,r)
    rec(0,0,0,None);return cnt
def connected(n,reg,g):
    cells={(r,c) for r in range(n) for c in range(n) if reg[r][c]==g}
    s=next(iter(cells));seen={s};st=[s]
    while st:
        r,c=st.pop()
        for q in((r+1,c),(r-1,c),(r,c+1),(r,c-1)):
            if q in cells and q not in seen:seen.add(q);st.append(q)
    return len(seen)==len(cells)
def nodes(n,reg):
    k=0
    def rec(r,cm,gm,prev):
        nonlocal k;k+=1
        if r==n:return
        for c in range(n):
            if cm>>c&1 or (prev>=0 and abs(c-prev)<2) or gm>>reg[r][c]&1:continue
            rec(r+1,cm|1<<c,gm|1<<reg[r][c],c)
    rec(0,0,0,-1);return k
lv={};seen=set()
for key,arr in pool.items():
    n=int(key);ok=[]
    for p in arr:
        reg,sol=p['reg'],p['sol']
        assert len(reg)==n and all(len(r)==n for r in reg)
        assert sorted({v for r in reg for v in r})==list(range(n))
        assert all(connected(n,reg,g) for g in range(n))
        assert sorted(sol)==list(range(n)) and len({reg[r][sol[r]] for r in range(n)})==n
        assert all(abs(sol[r]-sol[r+1])>=2 for r in range(n-1))
        assert count_sols(n,reg)==1
        k=canon(reg);assert k not in seen;seen.add(k)
        p['d']=nodes(n,reg);ok.append(p)
    ok.sort(key=lambda p:p['d'])
    lv[n]=ok[:COUNT[n]];print(n,len(ok),'verified, using',len(lv[n]))
# mixed order: early levels lean small, later lean big, never same size twice in a row
rnd=random.Random(2026);out=[];left={n:list(v) for n,v in lv.items()};prev=None
total=sum(len(v) for v in left.values())
for i in range(total):
    t=i/total
    if i==0:n=5
    else:
        opts=[n for n in left if left[n] and n!=prev] or [n for n in left if left[n]]
        w=[len(left[n])*(1.0+2.5*max(0,(1-t)*(10-n)/5 if t<.5 else t*(n-5)/5)) for n in opts]
        n=rnd.choices(opts,w)[0]
    p=left[n].pop(0);out.append({'n':n,'reg':p['reg'],'sol':p['sol']});prev=n
print(' '.join(str(o['n']) for o in out[:40]))
json.dump(out,open('levels.json','w'),separators=(',',':'))
print(len(out),'levels')
