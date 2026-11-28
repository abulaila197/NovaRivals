"""Makes the Star Links boards for one size: python3 gen_all.py <n> <count> <seed> > out.txt
Each line: n*n letters (a = trail 0 ...), each board rule-solvable (no guessing) and checked to have one answer."""
import random, sys, json
from gen import make
from unique import unique
from solver import W

PAIRS = {5: (4, 5), 6: (5, 6), 7: (6, 7), 8: (7, 8), 9: (8, 10), 10: (9, 11), 11: (10, 12), 12: (11, 13), 13: (12, 14), 14: (13, 15), 15: (14, 15)}

def canon(n, ends):
    best = None
    for t in range(8):
        def m(i):
            r, c = divmod(i, n)
            for _ in range(t % 4): r, c = c, n - 1 - r
            if t >= 4: c = n - 1 - c
            return r * n + c
        key = tuple(sorted(tuple(sorted((m(a), m(b)))) for a, b in ends))
        best = key if best is None or key < best else best
    return best

if __name__ == '__main__':
    n, count, seed = int(sys.argv[1]), int(sys.argv[2]), int(sys.argv[3])
    rnd = random.Random(seed)
    seen = set()
    out = 0
    while out < count:
        paths, steps = make(n, PAIRS[n][0], rnd, PAIRS[n][1])
        ends = [(p[0], p[-1]) for p in paths]
        key = canon(n, ends)
        if key in seen: continue
        sol = [0] * (n * n)
        for k, p in enumerate(paths):
            for c in p: sol[c] = k
        if not unique(n, ends, sol): continue
        seen.add(key)
        diff = sum(W[r] for r, b in steps)
        print(json.dumps({'g': ''.join(chr(97 + v) for v in sol), 'd': round(diff, 1), 'key': key}), flush=True)
        out += 1
