"""Faster board maker for big sizes: start with every tile as its own trail and join trail ends that touch, never letting
a trail run beside itself, until the board has the wanted number of trails (all 3+ tiles)."""
import random
from solver import nbrs

def grow2(n, rnd, lo, hi):
    N = n * n
    target = rnd.randint(lo, hi)
    for _ in range(200):
        own = list(range(N))
        paths = {i: [i] for i in range(N)}
        NB = [list(nbrs(n, i)) for i in range(N)]
        def ok(A, B):
            # A ends at A[-1], B starts at B[0], touching; nothing else of A may touch B
            sb = set(B)
            for x in A:
                for y in NB[x]:
                    if y in sb and not (x == A[-1] and y == B[0]):
                        return False
            return True
        stuck = 0
        while len(paths) > target or min(len(p) for p in paths.values()) < 3:
            ks = list(paths)
            m = min(len(paths[k]) for k in ks)
            # join short trails first, sometimes any trail so lengths vary
            pool = [k for k in ks if len(paths[k]) == m] if rnd.random() < 0.6 else ks
            k = rnd.choice(pool)
            p = paths[k]
            opts = []
            for e, A in ((p[-1], p), (p[0], p[::-1])):
                for f in NB[e]:
                    j = own[f]
                    if j == k: continue
                    q = paths[j]
                    if f == q[0]: B = q
                    elif f == q[-1]: B = q[::-1]
                    else: continue
                    if len(A) + len(B) > N / lo * 1.8: continue
                    if ok(A, B): opts.append((j, A + B))
            if not opts:
                stuck += 1
                if stuck > N * 6: break
                continue
            j, merged = rnd.choice(opts)
            del paths[j]
            paths[k] = merged
            for c in merged: own[c] = k
            if len(paths) < lo: break
        if lo <= len(paths) <= hi and min(len(p) for p in paths.values()) >= 3:
            return list(paths.values())
    return None
