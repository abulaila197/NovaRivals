import random,sys,json,time
def solutions(n,reg,limit=2):
    out=[];sol=[0]*n
    def rec(r,prev,cm,rm):
        if len(out)>=limit:return
        if r==n: out.append(sol[:]);return
        for c in range(n):
            if cm>>c&1:continue
            if prev>=0 and abs(c-prev)<2:continue
            g=reg[r][c]
            if rm>>g&1:continue
            sol[r]=c;rec(r+1,c,cm|1<<c,rm|1<<g)
    rec(0,-1,0,0);return out
def connected(n,reg,g,skip):
    cells=[(r,c) for r in range(n) for c in range(n) if reg[r][c]==g and (r,c)!=skip]
    if not cells:return False
    seen={cells[0]};st=[cells[0]];S=set(cells)
    while st:
        r,c=st.pop()
        for d in((1,0),(-1,0),(0,1),(0,-1)):
            q=(r+d[0],c+d[1])
            if q in S and q not in seen:seen.add(q);st.append(q)
    return len(seen)==len(S)
def make(n,rnd):
    while True:
        p=list(range(n));rnd.shuffle(p)
        if all(abs(p[i]-p[i+1])>=2 for i in range(n-1)):break
    reg=[[-1]*n for _ in range(n)];size=[1]*n
    for r in range(n):reg[r][p[r]]=r
    left=n*n-n
    while left:
        g=min(range(n),key=lambda g:size[g]+rnd.random()*n*1.5)
        cand=[(r+dr,c+dc) for r in range(n) for c in range(n) if reg[r][c]==g for dr,dc in((1,0),(-1,0),(0,1),(0,-1)) if 0<=r+dr<n and 0<=c+dc<n and reg[r+dr][c+dc]<0]
        if not cand:
            size[g]+=n;continue
        r,c=rnd.choice(cand);reg[r][c]=g;size[g]+=1;left-=1
    seeds={(r,p[r]) for r in range(n)}
    for it in range(400):
        s=solutions(n,reg)
        if len(s)==1:return reg,s[0]
        alt=s[0] if s[0]!=p else s[1]
        rows=[r for r in range(n) if alt[r]!=p[r]];rnd.shuffle(rows);done=False
        for r in rows:
            c=alt[r];g=reg[r][c]
            if (r,c) in seeds:continue
            nb=list({reg[r+dr][c+dc] for dr,dc in((1,0),(-1,0),(0,1),(0,-1)) if 0<=r+dr<n and 0<=c+dc<n and reg[r+dr][c+dc]!=g})
            rnd.shuffle(nb)
            if nb and connected(n,reg,g,(r,c)):
                reg[r][c]=nb[0];done=True;break
        if not done:return None
    return None
if __name__=='__main__':
    n=int(sys.argv[1]);rnd=random.Random(int(sys.argv[2]));t=time.time();k=0;ok=0
    while ok<int(sys.argv[3]):
        k+=1;x=make(n,rnd)
        if x:ok+=1
    print(n,'made',ok,'tries',k,'%.2fs'%(time.time()-t))
