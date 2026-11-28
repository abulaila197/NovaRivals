"""Reads boards (JSON lines) from stdin and prints only those with one answer under the full game rules."""
import json, sys
from unique import unique
from solver import nbrs
for l in sys.stdin:
    d = json.loads(l); g = d['g']; n = int(len(g) ** .5)
    sol = [ord(c) - 97 for c in g]; K = max(sol) + 1
    ends = [tuple(i for i in range(n * n) if sol[i] == k and sum(1 for j in nbrs(n, i) if sol[j] == k) == 1) for k in range(K)]
    if unique(n, ends, sol):
        print(json.dumps(d), flush=True)
