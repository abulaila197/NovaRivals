"""Star Links rule solver: deduces every tile's colour the way a person would, with no guessing.
Used by the level maker (keep only boards it finishes = one answer, no guessing) and to count steps for the rival adapter.
Model: each trail never runs beside itself, so a face has exactly 1 same-colour neighbour and a trail tile exactly 2."""
from collections import deque

# rule weights (how much thinking each kind of step takes), mirrored in src/features/star/profile.ts
W = {'only': 0.5, 'full': 0.7, 'square': 1.2, 'reach': 1.6, 'cut': 2.2}

def nbrs(n, i):
    r, c = divmod(i, n)
    if r: yield i - n
    if r < n - 1: yield i + n
    if c: yield i - 1
    if c < n - 1: yield i + 1

class Stuck(Exception):
    pass

def solve(n, ends, start=None, want_steps=False):
    """ends: list of (a, b) cell pairs per colour. start: optional dict cell->colour already known.
    Returns (grid or None, steps) where steps = [(rule, [(cell, colour), ...])]."""
    K = len(ends)
    N = n * n
    ep = {}
    for k, (a, b) in enumerate(ends):
        ep[a] = k; ep[b] = k
    dom = [set(range(K)) for _ in range(N)]
    for i, k in ep.items():
        dom[i] = {k}
    if start:
        for i, k in start.items():
            dom[i] = {k}
    NB = [list(nbrs(n, i)) for i in range(N)]
    need = [1 if i in ep else 2 for i in range(N)]
    steps = []

    def fix(i, k, rule, batch):
        if k not in dom[i]:
            raise Stuck('contradiction')
        if len(dom[i]) > 1:
            dom[i] = {k}
            batch.append((i, k))

    def remove(i, k):
        if k in dom[i]:
            dom[i].discard(k)
            if not dom[i]:
                raise Stuck('contradiction')
            return True
        return False

    def degree_pass():
        # 'only' / 'full': a fixed tile needs `need` same-colour neighbours
        changed = False
        for i in range(N):
            if len(dom[i]) != 1:
                continue
            k = next(iter(dom[i]))
            known = [j for j in NB[i] if dom[j] == {k}]
            maybe = [j for j in NB[i] if len(dom[j]) > 1 and k in dom[j]]
            if len(known) > need[i]:
                raise Stuck('contradiction')
            if len(known) == need[i] and maybe:
                for j in maybe:
                    remove(j, k)
                changed = True
            elif maybe and len(known) + len(maybe) == need[i]:
                batch = []
                for j in maybe:
                    fix(j, k, 'only', batch)
                steps.append(('only' if len(maybe) == 1 and not known else 'full', batch))
                return True
            elif len(known) + len(maybe) < need[i]:
                raise Stuck('contradiction')
        # an open tile: colour k is possible only if 2 neighbours can carry k
        for i in range(N):
            if len(dom[i]) <= 1:
                continue
            for k in list(dom[i]):
                if len(dom[i]) == 1:
                    break
                cnt = sum(1 for j in NB[i] if k in dom[j])
                knownk = sum(1 for j in NB[i] if dom[j] == {k} and sum(1 for x in NB[j] if x != i and dom[x] == {k}) >= need[j])
                if cnt < 2 or knownk:
                    remove(i, k); changed = True
            if len(dom[i]) == 1:
                steps.append(('only', [(i, next(iter(dom[i])))]))
                return True
        return changed

    def square_pass():
        # a trail never folds into a 2x2 block
        for r in range(n - 1):
            for c in range(n - 1):
                q = [r * n + c, r * n + c + 1, (r + 1) * n + c, (r + 1) * n + c + 1]
                fixed = [dom[i] for i in q if len(dom[i]) == 1]
                for k in set().union(*fixed) if fixed else ():
                    have = [i for i in q if dom[i] == {k}]
                    if len(have) == 3:
                        for i in q:
                            if len(dom[i]) > 1 and remove(i, k):
                                if len(dom[i]) == 1:
                                    steps.append(('square', [(i, next(iter(dom[i])))]))
                                    return True
                                return True
        return False

    def comp(k, skip=-1):
        a, b = ends[k]
        seen = {a}
        dq = deque([a])
        while dq:
            i = dq.popleft()
            for j in NB[i]:
                if j != skip and j not in seen and k in dom[j]:
                    seen.add(j); dq.append(j)
        return seen

    def reach_pass():
        changed = False
        for k in range(K):
            s = comp(k)
            if ends[k][1] not in s:
                raise Stuck('contradiction')
            for i in range(N):
                if k in dom[i] and i not in s and len(dom[i]) > 1:
                    remove(i, k); changed = True
                    if len(dom[i]) == 1:
                        steps.append(('reach', [(i, next(iter(dom[i])))]))
                        return True
        return changed

    def cut_pass():
        for k in range(K):
            for i in range(N):
                if len(dom[i]) > 1 and k in dom[i]:
                    if ends[k][1] not in comp(k, skip=i):
                        batch = []
                        fix(i, k, 'cut', batch)
                        steps.append(('cut', batch))
                        return True
        return False

    while True:
        if all(len(d) == 1 for d in dom):
            break
        try:
            if degree_pass() or square_pass() or reach_pass() or cut_pass():
                continue
        except Stuck:
            return None, steps
        return None, steps
    # whole-board check (sound deductions should guarantee it)
    grid = [next(iter(d)) for d in dom]
    for i in range(N):
        same = sum(1 for j in NB[i] if grid[j] == grid[i])
        if same != need[i]:
            return None, steps
    return grid, steps
