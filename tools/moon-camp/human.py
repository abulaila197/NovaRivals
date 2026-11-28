"""Moon Camp human solver: solves a board only with rules a person can see (no guessing).

Rules, easiest first (the level = the hardest rule a board needs):
  1 PLACE   a sector, row or column with one free tile left -> its stamp goes there
  1 CLEAR   a placed stamp clears its row, column, sector and the 8 tiles around it
  2 LINE    a sector whose free tiles sit in one row/column takes that line (X the rest of it);
            a row/column whose free tiles sit in one sector takes that sector (X the rest of it)
  3 TOUCH   a tile whose stamp would leave a sector, row or column with no free tile -> X
  4 GROUP   k sectors whose free tiles sit in exactly k rows/columns take those lines (k = 2, 3)
"""
from itertools import combinations


def parse(entry):
    d, s = entry.split('|')
    n = int(round(len(d) ** 0.5))
    reg = [[int(d[r * n + c], 36) for c in range(n)] for r in range(n)]
    return n, reg, [int(ch, 36) for ch in s]


def blocks(reg, a, b):
    (r, c), (rr, cc) = a, b
    return r == rr or c == cc or reg[r][c] == reg[rr][cc] or (abs(r - rr) <= 1 and abs(c - cc) <= 1)


def units(n, reg, free):
    """Free tiles of every sector, row and column that has no stamp yet."""
    out = []
    for g in range(n):
        out.append(('sector', g, [x for x in free if reg[x[0]][x[1]] == g]))
    for r in range(n):
        out.append(('row', r, [x for x in free if x[0] == r]))
    for c in range(n):
        out.append(('col', c, [x for x in free if x[1] == c]))
    return out


def step(n, reg, free, placed):
    """One move by the easiest rule. Returns (level, kind, unit, place_cells, x_cells) or None."""
    done_s = {reg[r][c] for r, c in placed}
    done_r = {r for r, _ in placed}
    done_c = {c for _, c in placed}
    live = [u for u in units(n, reg, free) if not ((u[0] == 'sector' and u[1] in done_s) or (u[0] == 'row' and u[1] in done_r) or (u[0] == 'col' and u[1] in done_c))]
    # 1 PLACE
    for kind, i, cells in live:
        if len(cells) == 1:
            return (1, 'place-' + kind, (kind, i), cells, [])
    # 2 LINE
    for kind, i, cells in live:
        if not cells:
            continue
        if kind == 'sector':
            rows = {r for r, _ in cells}
            cols = {c for _, c in cells}
            if len(rows) == 1:
                r = next(iter(rows)); xs = [x for x in free if x[0] == r and reg[x[0]][x[1]] != i]
                if xs: return (2, 'sector-row', (kind, i, 'row', r), [], xs)
            if len(cols) == 1:
                c = next(iter(cols)); xs = [x for x in free if x[1] == c and reg[x[0]][x[1]] != i]
                if xs: return (2, 'sector-col', (kind, i, 'col', c), [], xs)
        else:
            secs = {reg[r][c] for r, c in cells}
            if len(secs) == 1:
                g = next(iter(secs)); xs = [x for x in free if reg[x[0]][x[1]] == g and (x[0] if kind == 'row' else x[1]) != i]
                if xs: return (2, kind + '-sector', (kind, i, 'sector', g), [], xs)
    # 3 TOUCH
    for x in free:
        for kind, i, cells in live:
            if x in cells or not cells:
                continue
            if all(blocks(reg, x, y) for y in cells):
                return (3, 'touch', (kind, i), [], [x])
    # 4 GROUP
    secs = [u for u in live if u[0] == 'sector' and u[2]]
    for k in (2, 3):
        for combo in combinations(secs, k):
            cells = [x for u in combo for x in u[2]]
            gs = {u[1] for u in combo}
            for axis in (0, 1):
                lines = {x[axis] for x in cells}
                if len(lines) == k:
                    xs = [x for x in free if x[axis] in lines and reg[x[0]][x[1]] not in gs]
                    if xs: return (4, 'group', ('sectors', tuple(sorted(gs)), 'rows' if axis == 0 else 'cols', tuple(sorted(lines))), [], xs)
    return None


def solve(n, reg, sol=None):
    """Returns (solved, hardest_level, steps, first_kind)."""
    free = {(r, c) for r in range(n) for c in range(n)}
    placed = []
    hardest = 0
    steps = 0
    first = None
    while len(placed) < n:
        s = step(n, reg, free, placed)
        if not s:
            return False, hardest, steps, first
        lvl, kind, unit, put, xs = s
        first = first or kind
        hardest = max(hardest, lvl)
        steps += 1
        for p in put:
            if sol is not None and sol[p[0]] != p[1]:
                raise AssertionError('wrong placement')
            placed.append(p)
            free -= {y for y in free if blocks(reg, p, y)}
        for x in xs:
            if sol is not None and sol[x[0]] == x[1]:
                raise AssertionError('X on solution')
            free.discard(x)
    return True, hardest, steps, first


if __name__ == '__main__':
    import json, sys
    from collections import Counter
    L = json.load(open(sys.argv[1]))
    res = Counter()
    for e in L:
        n, reg, sol = parse(e)
        ok, h, st, first = solve(n, reg, sol)
        res[(n, ok, h)] += 1
    for k in sorted(res): print(k, res[k])
