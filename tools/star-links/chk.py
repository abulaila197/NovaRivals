import json, sys
from unique import unique
from solver import nbrs
ok=bad=0
for l in open(sys.argv[1]):
    g=json.loads(l)['g']; n=int(len(g)**.5)
    sol=[ord(c)-97 for c in g]; K=max(sol)+1
    ends=[tuple(i for i in range(n*n) if sol[i]==k and sum(1 for j in nbrs(n,i) if sol[j]==k)==1) for k in range(K)]
    if unique(n,ends,sol): ok+=1
    else: bad+=1
print(sys.argv[1], 'unique', ok, 'not', bad)
