"""One-answer checks for the board maker: reads {"g": answer} lines, answers {"u": true} or {"alt": other answer}."""
import json, sys
from unique import unique
from solver import nbrs
for l in sys.stdin:
    g = json.loads(l)['g']; n = int(len(g) ** .5)
    sol = [ord(c) - 97 for c in g]; K = max(sol) + 1
    ends = [tuple(i for i in range(n * n) if sol[i] == k and sum(1 for j in nbrs(n, i) if sol[j] == k) == 1) for k in range(K)]
    r = unique(n, ends, sol, True)
    print(json.dumps({'u': True} if r is True else {'alt': r if r else None}), flush=True)
