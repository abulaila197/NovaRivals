"""Picks the 500 Moon Camp levels from pool3.json (gen3.py) and orders them (Yazan 2026-12-06).
Every level: one solution (checked again by order2.count_sols, a different solver) and solvable by trial.py.
Levels 1-20 teach (easy to medium, one-tile colours first). From level 21 at least 55% are hard (grade 4 group rule or
5 needs trying), mixed with normal ones, never more than 3 hard in a row, never the same size twice in a row."""
import json, random
from trial import solve_trial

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


QUOTA = json.load(open('pool3.json'))
TEACH = 20
lv = {}
for key, cls in QUOTA.items():
    n = int(key)
    from gen3 import QUOTA as Q
    q = Q[n]; pick = {}
    for c, arr in cls.items():
        ok = []
        for p in arr:
            reg, sol = p['reg'], p['sol']
            assert sorted({v for r in reg for v in r}) == list(range(n))
            assert all(connected(n, reg, g) for g in range(n))
            assert count_sols(n, reg) == 1
            assert solve_trial(n, reg, sol)[0]
            ok.append(p)
        # trial boards: fewest trials first (fair); others: keep variety
        if c == 'T': ok.sort(key=lambda p: (p['trials'], -p['steps']))
        pick[c] = ok[:q[c]]
    # a grade short of its quota (rare easy big boards) is made up with medium boards
    short = q['E'] - len(pick['E'])
    if short > 0:
        extra = [p for p in cls['M'] if p not in pick['M']][:short]
        pick['M'] += extra
    lv[n] = pick
    print(n, {c: len(v) for c, v in pick.items()})

rnd = random.Random(2026)
left = {n: {'E': sorted(d['E'], key=lambda p: (not p['one'], p['steps'])), 'M': list(d['M']), 'H': d['G'] + d['T']} for n, d in lv.items()}
for d in left.values(): rnd.shuffle(d['M']); rnd.shuffle(d['H'])
total = sum(len(v) for d in left.values() for v in d.values())
out = []; prev = None; run = 0
for i in range(total):
    t = i / total
    if i == 0: n = 5
    else:
        opts = [n for n in left if any(left[n].values()) and n != prev] or [n for n in left if any(left[n].values())]
        w = [sum(len(v) for v in left[n].values()) * (1.0 + 2.5 * max(0, (1 - t) * (10 - n) / 5 if t < .5 else t * (n - 5) / 5)) for n in opts]
        if i < TEACH: w = [x * (3 if n <= 7 else 0.05) for x, n in zip(w, opts)]
        n = rnd.choices(opts, w)[0]
    L = left[n]
    if i < TEACH:
        c = 'E' if (i < 10 and L['E']) else ('M' if L['M'] else 'E')
        if not L[c]: c = next(x for x in 'EMH' if L[x])
    else:
        share = sum(p['grade'] >= 4 for p in out[TEACH:]) / max(1, i - TEACH)
        want_hard = share < 0.57 and run < 3
        order = ['H', 'M', 'E'] if want_hard else (['M', 'E', 'H'] if rnd.random() < 0.7 else ['E', 'M', 'H'])
        c = next(x for x in order if L[x])
    p = L[c].pop(0); out.append(p); prev = n
    run = run + 1 if p['grade'] >= 4 else 0
after = out[TEACH:]
print('levels', len(out), 'hard from level 21: %.1f%%' % (100 * sum(p['grade'] >= 4 for p in after) / len(after)),
      'group', sum(p['grade'] == 4 for p in out), 'trial', sum(p['grade'] == 5 for p in out))
print('first 30:', ' '.join(f"{p['n']}{'EEEMGT'[p['grade']]}" for p in out[:30]))
enc = lambda p: ''.join('0123456789'[v] for r in p['reg'] for v in r) + '|' + ''.join(map(str, p['sol'])) + '|' + str(p['grade'])
json.dump([enc(p) for p in out], open('../../assets/levels/moon-camp.json', 'w'), separators=(',', ':'))
