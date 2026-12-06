"""Moon Camp levels v3 (Yazan 2026-12-06: "all levels are easy too much, at least 50% should be very hard; some should
need thinking, trying, mistakes or helpers"). Every board still has exactly one solution (gen.py, checked again by
order3.py with a second solver). Grades from trial.py: 1-3 human rules, 4 GROUP rule, 5 needs trying a tile.
Quotas per size give 273 of 500 boards grade 4-5. Output pool3.json for order3.py.

python3 tools/moon-camp/gen3.py <processes>
"""
import json, random, sys, time
from multiprocessing import Pool
from gen2 import make
from gen_all import canon
from trial import solve_trial

# per size: easy (grade 1-2), medium (3), group (4), trial (5)
QUOTA = {
    5: {'E': 15, 'M': 25, 'G': 8, 'T': 2},
    6: {'E': 15, 'M': 30, 'G': 20, 'T': 15},
    7: {'E': 10, 'M': 35, 'G': 30, 'T': 25},
    8: {'E': 10, 'M': 35, 'G': 32, 'T': 33},
    9: {'E': 7, 'M': 25, 'G': 28, 'T': 30},
    10: {'E': 5, 'M': 15, 'G': 22, 'T': 28},
}
CLS = {1: 'E', 2: 'E', 3: 'M', 4: 'G', 5: 'T'}


def job(a):
    n, seed = a; rnd = random.Random(seed)
    while True:
        x = make(n, rnd, rnd.choice([0, 0, 0, 1]))
        if not x: continue
        reg, sol = x
        ok, grade, steps, trials, rule = solve_trial(n, reg, sol)
        if not ok: continue
        one = any(sum(row.count(g) for row in reg) == 1 for g in range(n))
        return {'n': n, 'reg': reg, 'sol': sol, 'grade': grade, 'steps': steps, 'trials': trials, 'one': one}


if __name__ == '__main__':
    procs = int(sys.argv[1]); t0 = time.time(); seen = set(); pool = {n: {c: [] for c in 'EMGT'} for n in QUOTA}
    for n in sorted(QUOTA, reverse=True):
        q = QUOTA[n]; ts = time.time(); got = 0
        need = lambda: any(len(pool[n][c]) < q[c] * 1.3 for c in q)
        with Pool(procs) as p:
            for r in p.imap_unordered(job, ((n, 9000000 + n * 100000 + i) for i in range(10 ** 6)), chunksize=1):
                k = canon(r['reg'])
                if k in seen: continue
                seen.add(k)
                c = CLS[r['grade']]
                if len(pool[n][c]) < q[c] * 1.3: pool[n][c].append(r)
                got += 1
                if got % 40 == 0: print(' ', n, got, {c: len(v) for c, v in pool[n].items()}, '%.0fs' % (time.time() - ts), flush=True)
                if not need(): p.terminate(); break
                # easy big boards are rare: after 12 min a size keeps what it has (order3 fills gaps from other grades)
                if time.time() - ts > 720 and all(len(pool[n][c]) >= q[c] for c in 'MGT'): p.terminate(); break
                if time.time() - ts > 1500: p.terminate(); break
        print(n, {c: len(v) for c, v in pool[n].items()}, '%.0fs' % (time.time() - t0), flush=True)
    json.dump(pool, open('pool3.json', 'w'))
