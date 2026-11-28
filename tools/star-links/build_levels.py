"""Picks the 500 Star Links levels from out/*.jsonl and writes assets/levels/star-links.json in a mixed size order
(same method as Moon Camp: early levels lean small, later lean big, never the same size twice in a row).
Each board is checked again: every tile in one trail, trails never run beside themselves, the rule solver finishes it,
and no two boards are the same even turned or flipped."""
import json, glob, random
from solver import solve, nbrs

COUNT = {5: 50, 6: 80, 7: 100, 8: 110, 9: 90, 10: 70}

def parse(g):
    n = int(len(g) ** 0.5); assert n * n == len(g)
    sol = [ord(c) - 97 for c in g]
    K = max(sol) + 1
    ends = []
    for k in range(K):
        cells = [i for i in range(n * n) if sol[i] == k]
        e = [i for i in cells if sum(1 for j in nbrs(n, i) if sol[j] == k) == 1]
        assert len(e) == 2, (g, k)
        assert all(sum(1 for j in nbrs(n, i) if sol[j] == k) == 2 for i in cells if i not in e)
        ends.append(tuple(e))
    return n, sol, ends

from gen_all import canon
pool = {}
seen = set()
for f in sorted(glob.glob('out/*.jsonl')):
    for line in open(f):
        o = json.loads(line)
        n, sol, ends = parse(o['g'])
        key = canon(n, ends)
        if key in seen: continue
        seen.add(key)
        grid, _ = solve(n, ends)
        assert grid == sol
        pool.setdefault(n, []).append(o)
lv = {}
for n, arr in pool.items():
    arr.sort(key=lambda o: o['d'])
    # spread over the difficulty range (not only the easiest)
    m = COUNT[n]; step = len(arr) / m
    lv[n] = [arr[int(i * step)] for i in range(m)]
    print(n, len(arr), 'unique, using', m)
rnd = random.Random(2026); out = []; left = {n: list(v) for n, v in lv.items()}; prev = None
total = sum(len(v) for v in left.values())
for i in range(total):
    t = i / total
    if i == 0: n = 5
    else:
        opts = [n for n in left if left[n] and n != prev] or [n for n in left if left[n]]
        w = [len(left[n]) * (1.0 + 2.5 * max(0, (1 - t) * (10 - n) / 5 if t < .5 else t * (n - 5) / 5)) for n in opts]
        n = rnd.choices(opts, w)[0]
    out.append(left[n].pop(0)['g']); prev = n
json.dump(out, open('../../assets/levels/star-links.json', 'w'))
print(len(out), [int(len(g) ** .5) for g in out[:30]])
