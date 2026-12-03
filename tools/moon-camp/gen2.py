"""Moon Camp levels v2 (Yazan 2026-11-28): every board has one solution AND can be solved by the human rules in
human.py, no guessing. Many boards get a one-tile sector, so a player always has a clear place to start."""
import json, random, sys, time
from multiprocessing import Pool
from gen import solutions, connected
from gen_all import canon
from human import solve

COUNT = {5: 50, 6: 80, 7: 100, 8: 110, 9: 90, 10: 70}


def make(n, rnd, singles):
    while True:
        p = list(range(n)); rnd.shuffle(p)
        if all(abs(p[i] - p[i + 1]) >= 2 for i in range(n - 1)): break
    reg = [[-1] * n for _ in range(n)]; size = [1] * n
    for r in range(n): reg[r][p[r]] = r
    frozen = set(rnd.sample(range(n), singles))
    for g in frozen: size[g] = 10 ** 6
    left = n * n - n
    while left:
        g = min(range(n), key=lambda g: size[g] + rnd.random() * n * 1.5)
        cand = [(r + dr, c + dc) for r in range(n) for c in range(n) if reg[r][c] == g for dr, dc in ((1, 0), (-1, 0), (0, 1), (0, -1)) if 0 <= r + dr < n and 0 <= c + dc < n and reg[r + dr][c + dc] < 0]
        if not cand:
            if size[g] >= 10 ** 6: return None
            size[g] += n; continue
        r, c = rnd.choice(cand); reg[r][c] = g; size[g] += 1; left -= 1
    seeds = {(r, p[r]) for r in range(n)}
    for _ in range(400):
        s = solutions(n, reg)
        if len(s) == 1: return reg, s[0]
        alt = s[0] if s[0] != p else s[1]
        rows = [r for r in range(n) if alt[r] != p[r]]; rnd.shuffle(rows); done = False
        for r in rows:
            c = alt[r]; g = reg[r][c]
            if (r, c) in seeds: continue
            nb = list({reg[r + dr][c + dc] for dr, dc in ((1, 0), (-1, 0), (0, 1), (0, -1)) if 0 <= r + dr < n and 0 <= c + dc < n and reg[r + dr][c + dc] != g})
            rnd.shuffle(nb)
            if nb and connected(n, reg, g, (r, c)):
                reg[r][c] = nb[0]; done = True; break
        if not done: return None
    return None


def job(a):
    n, seed = a; rnd = random.Random(seed)
    while True:
        singles = rnd.choice([1, 1, 1, 2, 0])
        x = make(n, rnd, singles)
        if not x: continue
        reg, sol = x
        ok, hard, steps, first = solve(n, reg, sol)
        if ok:
            one = any(sum(row.count(g) for row in reg) == 1 for g in range(n))
            return {'n': n, 'reg': reg, 'sol': sol, 'hard': hard, 'steps': steps, 'one': one}


if __name__ == '__main__':
    mult = float(sys.argv[2]) if len(sys.argv) > 2 else 2.0
    tasks = [(n, 7000000 + n * 100000 + i) for n, c in COUNT.items() for i in range(int(c * mult))]
    tasks.sort(key=lambda t: -t[0])
    t = time.time(); res = []
    with Pool(int(sys.argv[1])) as p:
        for r in p.imap_unordered(job, tasks):
            res.append(r)
            if len(res) % 100 == 0: print(len(res), '%.0fs' % (time.time() - t), flush=True)
    seen = set(); out = {n: [] for n in COUNT}
    for r in res:
        k = canon(r['reg'])
        if k in seen: continue
        seen.add(k); out[r['n']].append(r)
    for n in COUNT: print(n, len(out[n]), 'unique', sum(x['one'] for x in out[n]), 'with a 1-tile sector')
    json.dump(out, open('pool2.json', 'w'))
