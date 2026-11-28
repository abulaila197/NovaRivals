"""Big boards: grow trails freely (gen.grow, any count), then join touching trail ends (never running beside itself)
until the count fits."""
from gen import grow
from solver import nbrs

def merge_down(n, paths, rnd, hi):
    NB = [list(nbrs(n, i)) for i in range(n * n)]
    paths = [list(p) for p in paths]
    while len(paths) > hi:
        opts = []
        for i, p in enumerate(paths):
            for A in (p, p[::-1]):
                for f in NB[A[-1]]:
                    for j, q in enumerate(paths):
                        if j <= i: continue
                        if f == q[0]: B = q
                        elif f == q[-1]: B = q[::-1]
                        else: continue
                        sb = set(B)
                        if all(not (y in sb and not (x == A[-1] and y == B[0])) for x in A for y in NB[x]):
                            opts.append((len(A) + len(B), i, j, A + B))
        if not opts: return None
        opts.sort(key=lambda o: o[0])
        _, i, j, m = rnd.choice(opts[:max(1, len(opts) // 3)])
        paths = [p for k, p in enumerate(paths) if k not in (i, j)] + [m]
    return paths

def grow3(n, rnd, lo, hi):
    p = grow(n, rnd, lo, 10 ** 6)
    if not p: return None
    p = merge_down(n, p, rnd, hi)
    if p and len(p) >= lo: return p
    return None
