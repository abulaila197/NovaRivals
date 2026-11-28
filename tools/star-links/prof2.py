import random, time, sys
from grow3 import grow3 as grow2
from solver import solve
n=int(sys.argv[1]); lo,hi=int(sys.argv[2]),int(sys.argv[3])
rnd=random.Random(int(sys.argv[4]) if len(sys.argv)>4 else 5); t=time.time(); g=s=0
while time.time()-t<60:
    p=grow2(n,rnd,lo,hi)
    if not p: continue
    g+=1
    grid,st=solve(n,[(x[0],x[-1]) for x in p])
    if grid: s+=1
print(n,lo,hi,'grown',g,'solved',s,round(time.time()-t))
