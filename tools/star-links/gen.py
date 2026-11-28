import random, sys
from solver import solve, nbrs

def grow(n, rnd, pairs, hi=None):
    hi = hi or pairs
    """Random partition of the n x n grid into `pairs` trails that never run beside themselves (len >= 3)."""
    N = n * n
    for _ in range(4000):
        g = [-1] * N
        paths = []
        ok = True
        target = N / ((pairs + hi) / 2)
        while -1 in g:
            free = [i for i in range(N) if g[i] == -1]
            deg = lambda i: sum(1 for j in nbrs(n, i) if g[j] == -1)
            m = min(deg(i) for i in free)
            s = rnd.choice([i for i in free if deg(i) == m])
            k = len(paths); p = [s]; g[s] = k
            L = max(3, int(rnd.gauss(target, target * 0.45)))
            while len(p) < L:
                h = p[-1]
                cand = [j for j in nbrs(n, h) if g[j] == -1 and all(g[x] != k or x == h for x in nbrs(n, j))]
                if not cand: break
                m2 = min(deg(j) for j in cand)
                pick = [j for j in cand if deg(j) == m2] if rnd.random() < 0.7 else cand
                j = rnd.choice(pick); g[j] = k; p.append(j)
            paths.append(p)
        # merge too-short trails into a neighbour trail's end when it stays clean
        changed = True
        while changed:
            changed = False
            for k, p in enumerate(paths):
                if p and len(p) < 3:
                    for end in (p[0], p[-1]):
                        for k2, q in enumerate(paths):
                            if k2 == k or not q: continue
                            for qe, rev in ((q[-1], False), (q[0], True)):
                                if end in nbrs(n, qe):
                                    seq = (p if end == p[0] else p[::-1])
                                    newq = (q[::-1] if rev else q) + seq
                                    cells = set(newq)
                                    clean = all(sum(1 for x in nbrs(n, c) if x in cells) <= (1 if idx in (0, len(newq) - 1) else 2) for idx, c in enumerate(newq))
                                    if clean:
                                        paths[k2] = newq; paths[k] = []; changed = True
                                        break
                            if changed: break
                        if changed: break
                if changed: break
        paths = [p for p in paths if p]
        if any(len(p) < 3 for p in paths): continue
        if not pairs <= len(paths) <= hi: continue
        return paths
    return None

def make(n, pairs, rnd, hi=None):
    while True:
        paths = grow(n, rnd, pairs, hi)
        if not paths: continue
        ends = [(p[0], p[-1]) for p in paths]
        grid, steps = solve(n, ends)
        if grid is None: continue
        sol = [0] * (n * n)
        for k, p in enumerate(paths):
            for c in p: sol[c] = k
        assert grid == sol, 'solver disagrees'
        return paths, steps

if __name__ == '__main__':
    import time
    rnd = random.Random(int(sys.argv[3]) if len(sys.argv) > 3 else 1)
    n, pairs = int(sys.argv[1]), int(sys.argv[2])
    t = time.time()
    for _ in range(3):
        paths, steps = make(n, pairs, rnd)
        from collections import Counter
        print(n, pairs, round(time.time() - t, 2), Counter(s[0] for s in steps), [len(p) for p in paths])
        t = time.time()
