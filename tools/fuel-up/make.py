"""
Fuel Up boards (game 3, Yazan 2026-12-02): colour-pour puzzles with 4 layers per capsule, n colours, n + 2 capsules.

For every board a search finds a short solution (A* on "runs left", weighted on big boards), so the app knows the
board can be solved, how many pours a good solution takes (the move limit is built on it) and the pours in order
(Reveal and the rival profile use them). Nothing is solved while a level loads.

Output: assets/levels/fuel-up.json, a list of "<tubes> <best> <pours>":
  tubes = capsules bottom to top, one letter per layer (a = colour 0), joined by '.', empty capsule = ''
  best  = pours in the found solution
  pours = 2 base-36 characters per pour: from, to

python3 tools/fuel-up/make.py            (all 500, uses every core)
"""
import heapq
import json
import multiprocessing as mp
import os
import random
import sys

CAP = 4
B36 = '0123456789abcdefghijklmnopqrstuvwxyz'

# colours per board: how many of each (500 in all), 3 colours is the tutorial only
COUNTS = {4: 40, 5: 50, 6: 60, 7: 65, 8: 65, 9: 65, 10: 60, 11: 50, 12: 45}


def runs(t):
    r = 0
    for i, c in enumerate(t):
        if i == 0 or t[i - 1] != c:
            r += 1
    return r


def h(state, n):
    return sum(runs(t) for t in state) - n


def top_run(t):
    c = t[-1]
    k = 1
    while k < len(t) and t[-1 - k] == c:
        k += 1
    return c, k


def done(t):
    return len(t) == CAP and all(x == t[0] for x in t)


def moves(state):
    out = []
    for i, a in enumerate(state):
        if not a or done(a):
            continue
        c, k = top_run(a)
        uniform = k == len(a)
        tried_empty = False
        for j, b in enumerate(state):
            if i == j or len(b) >= CAP:
                continue
            if b and b[-1] != c:
                continue
            if not b:
                # a capsule of one colour poured into an empty one changes nothing; one empty target is enough
                if uniform or tried_empty:
                    continue
                tried_empty = True
            m = min(k, CAP - len(b))
            out.append((i, j, m))
    return out


def apply(state, i, j, m):
    s = list(state)
    a, b = s[i], s[j]
    s[i] = a[:-m]
    s[j] = b + a[-m:]
    return tuple(s)


def replay(start, path):
    """The pours are stored as capsule positions of the START order, so replay them on the real list to check."""
    st = [list(t) for t in start]
    for i, j in path:
        a, b = st[i], st[j]
        assert a and len(b) < CAP and (not b or b[-1] == a[-1])
        c, k = top_run(a)
        m = min(k, CAP - len(b))
        st[j] = b + a[-m:]
        st[i] = a[:-m]
    assert all(not t or done(t) for t in st)


def make(args):
    n, seed = args
    r = random.Random(seed)
    while True:
        pool = [c for c in range(n) for _ in range(CAP)]
        r.shuffle(pool)
        tubes = [tuple(pool[i * CAP:(i + 1) * CAP]) for i in range(n)] + [(), ()]
        # nothing finished at the start, and no capsule already 3 of one colour on top
        if any(done(t) for t in tubes) or any(top_run(t)[1] >= 3 for t in tubes if t):
            continue
        if h(tubes, n) < n + n // 2:
            continue
        path = solve_pos(tubes, n)
        if path is None:
            continue
        replay(tubes, path)
        enc = '.'.join(''.join(chr(97 + c) for c in t) for t in tubes)
        pours = ''.join(B36[i] + B36[j] for i, j in path)
        return f'{enc} {len(path)} {pours}', n


def solve_pos(tubes, n):
    # small boards: plain A* (shortest); bigger boards: weighted, then try to shorten with a tighter weight
    best = None
    for w, lim in ((1.0, 150000), (1.4, 250000), (2.0, 400000), (3.0, 600000)):
        p = solve_positional(tubes, n, w, lim)
        if p is not None and (best is None or len(p) < len(best)):
            best = p
            if w == 1.0:
                break
        if best is not None and w >= 1.4:
            break
    return best


def solve_positional(start, n, weight, limit):
    start = tuple(start)
    g0 = {start: 0}
    parent = {start: None}
    pq = [(weight * h(start, n), 0, start)]
    seen = 0
    closed = set()
    while pq:
        f, g, st = heapq.heappop(pq)
        if st in closed:
            continue
        closed.add(st)
        if all(not t or done(t) for t in st):
            path = []
            while parent[st] is not None:
                ps, i, j = parent[st]
                path.append((i, j))
                st = ps
            path.reverse()
            return path
        seen += 1
        if seen > limit:
            return None
        for i, j, m in moves(st):
            ns = apply(st, i, j, m)
            ng = g + 1
            if ng < g0.get(ns, 1 << 30):
                g0[ns] = ng
                parent[ns] = (st, i, j)
                heapq.heappush(pq, (ng + weight * h(ns, n), ng, ns))
    return None


def order(counts, seed=7):
    """Mixed order like Moon Camp: never the same size twice in a row, early levels lean small, late lean big."""
    r = random.Random(seed)
    left = dict(counts)
    total = sum(left.values())
    sizes = sorted(left)
    out = []
    prev = None
    for pos in range(total):
        x = pos / max(1, total - 1)
        cands = [s for s in sizes if left[s] > 0 and s != prev] or [s for s in sizes if left[s] > 0]
        lo, hi = sizes[0], sizes[-1]
        def wt(s):
            t = (s - lo) / (hi - lo)
            pref = 1.0 - abs(t - (0.15 + 0.7 * x)) * 1.6
            return max(0.05, pref) * left[s]
        ws = [wt(s) for s in cands]
        s = r.choices(cands, ws)[0]
        out.append(s)
        left[s] -= 1
        prev = s
    return out


if __name__ == '__main__':
    root = os.path.dirname(os.path.abspath(__file__))
    dest = os.path.join(root, '..', '..', 'assets', 'levels', 'fuel-up.json')
    seq = order(COUNTS)
    jobs = [(n, 1000 + i * 7919) for i, n in enumerate(seq)]
    with mp.Pool() as pool:
        res = pool.map(make, jobs, chunksize=4)
    boards = [b for b, _ in res]
    # no board twice (same capsules in any order)
    keys = set()
    for b in boards:
        k = tuple(sorted(b.split(' ')[0].split('.')))
        assert k not in keys, 'duplicate board'
        keys.add(k)
    json.dump(boards, open(dest, 'w'), separators=(',', ':'))
    by = {}
    for b, n in res:
        by.setdefault(n, []).append(int(b.split(' ')[1]))
    for n in sorted(by):
        v = by[n]
        print(n, len(v), 'pours min/avg/max', min(v), round(sum(v) / len(v), 1), max(v))
    print('wrote', dest, os.path.getsize(dest), 'bytes')
