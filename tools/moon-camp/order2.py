"""Picks the 500 Moon Camp levels from pool2.json (gen2.py) and orders them (Yazan 2026-11-28).
Every level: one solution (checked again by an independent solver), solvable by the human rules, no guessing.
Levels with a one-tile colour are preferred everywhere and are the only kind used in the first 150 levels.
Sizes stay mixed (never the same size twice in a row); inside a size, easier boards come first."""
import json, random
from gen_all import canon
from human import solve


def count_sols(n, reg):
    """Independent check: column by column (gen.py works row by row), counts up to 2."""
    cnt = 0
    def rec(c, used_rows, used_regs, prev):
        nonlocal cnt
        if cnt > 1: return
        if c == n: cnt += 1; return
        for r in range(n):
            if used_rows >> r & 1 or (prev is not None and abs(r - prev) <= 1): continue
            g = reg[r][c]
            if used_regs >> g & 1: continue
            rec(c + 1, used_rows | 1 << r, used_regs | 1 << g, r)
    rec(0, 0, 0, None)
    return cnt


def connected(n, reg, g):
    cells = {(r, c) for r in range(n) for c in range(n) if reg[r][c] == g}
    s = next(iter(cells)); seen = {s}; st = [s]
    while st:
        r, c = st.pop()
        for q in ((r + 1, c), (r - 1, c), (r, c + 1), (r, c - 1)):
            if q in cells and q not in seen: seen.add(q); st.append(q)
    return len(seen) == len(cells)

COUNT = {5: 50, 6: 80, 7: 100, 8: 110, 9: 90, 10: 70}
pool = json.load(open('pool2.json'))
lv = {}
seen = set()
for key, arr in pool.items():
    n = int(key); ok = []
    for p in arr:
        reg, sol = p['reg'], p['sol']
        assert sorted({v for r in reg for v in r}) == list(range(n))
        assert all(connected(n, reg, g) for g in range(n))
        assert count_sols(n, reg) == 1
        assert solve(n, reg, sol)[0]
        k = canon(reg)
        if k in seen: continue
        seen.add(k); ok.append(p)
    ok.sort(key=lambda p: (not p['one'], p['hard'], p['steps']))
    pick = ok[:COUNT[n]]
    pick.sort(key=lambda p: (p['hard'], p['steps']))
    lv[n] = pick
    print(n, len(ok), 'ok, using', len(pick), 'with one-tile colour', sum(p['one'] for p in pick))
rnd = random.Random(2026); out = []; prev = None
left = {n: list(v) for n, v in lv.items()}
total = sum(len(v) for v in left.values())
for i in range(total):
    t = i / total
    if i == 0: n = 5
    else:
        opts = [n for n in left if left[n] and n != prev] or [n for n in left if left[n]]
        w = [len(left[n]) * (1.0 + 2.5 * max(0, (1 - t) * (10 - n) / 5 if t < .5 else t * (n - 5) / 5)) for n in opts]
        n = rnd.choices(opts, w)[0]
    # early levels must start from a one-tile colour
    cands = left[n]
    j = 0
    if i < 150:
        j = next((x for x, p in enumerate(cands) if p['one']), 0)
    p = cands.pop(j); out.append(p); prev = n
early = sum(p['one'] for p in out[:150]); print('first 150 with one-tile colour:', early)
print(' '.join(str(o['n']) for o in out[:40]))
enc = lambda p: ''.join('0123456789'[v] for r in p['reg'] for v in r) + '|' + ''.join(map(str, p['sol']))
json.dump([enc(p) for p in out], open('moon-camp.json', 'w'), separators=(',', ':'))
print(len(out), 'levels;', sum(p['one'] for p in out), 'with a one-tile colour')
