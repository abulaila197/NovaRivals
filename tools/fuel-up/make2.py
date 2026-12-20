"""
Fuel Up boards v2 (Yazan 2026-12-06: "too easy and not challenging, make at least 50% require thinking and helpers").

Same output format as make.py (assets/levels/fuel-up.json, "<tubes> <best> <pours>"), same sizes and mixed order.
Every board is solved by make.py's search (so it can be finished and the move limit is built on a real solution) and
graded by grade.stuck_rate(): how often a casual player who pours without planning ends up with no pour left.
  HARD   stuck >= 0.75. On 4-7 colours most hard boards have only ONE empty capsule (Extra capsule then really helps).
  NORMAL the lowest-stuck boards of that size.
Levels 1-15 are all normal (they teach); after that at least 55% are hard, mixed in, never two sizes in a row.

python3 tools/fuel-up/make2.py <processes>
"""
import json, multiprocessing as mp, os, random, sys, time
from make import CAP, B36, done, top_run, h, solve_pos, replay, order
from grade import stuck_rate

COUNTS = {4: 40, 5: 50, 6: 60, 7: 65, 8: 65, 9: 65, 10: 60, 11: 50, 12: 45}
HARD = {4: 12, 5: 22, 6: 30, 7: 35, 8: 38, 9: 40, 10: 40, 11: 35, 12: 33}
TEACH = 15


def cand(args):
    n, seed = args
    r = random.Random(seed)
    one = n <= 7 and r.random() < 0.6
    while True:
        pool = [c for c in range(n) for _ in range(CAP)]
        r.shuffle(pool)
        tubes = [tuple(pool[i * CAP:(i + 1) * CAP]) for i in range(n)] + ([()] if one else [(), ()])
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
        return {'n': n, 'raw': f'{enc} {len(path)} {pours}', 'stuck': stuck_rate(tubes, 80, seed), 'one': one, 'key': tuple(sorted(enc.split('.')))}


if __name__ == '__main__':
    procs = int(sys.argv[1]); t0 = time.time()
    root = os.path.dirname(os.path.abspath(__file__))
    pools = {}
    with mp.Pool(procs) as p:
        for n in COUNTS:
            want = COUNTS[n] - HARD[n]
            res = []; seen = set(); i = 0
            while True:
                batch = p.map(cand, [(n, 500000 + n * 100000 + i + j) for j in range(procs * 6)], chunksize=1)
                i += procs * 6
                for b in batch:
                    if b['key'] in seen: continue
                    seen.add(b['key']); res.append(b)
                hard = [b for b in res if b['stuck'] >= 0.75]
                if (len(hard) >= HARD[n] and len(res) - len(hard) >= want) or len(res) > 6 * COUNTS[n]: break
            res.sort(key=lambda b: b['stuck'])
            hard = [b for b in res if b['stuck'] >= 0.75][-HARD[n]:]
            hk = {id(b) for b in hard}
            normal = [b for b in res if id(b) not in hk][:COUNTS[n] - len(hard)]
            for b in hard: b['hard'] = True
            for b in normal: b['hard'] = False
            pools[n] = {'hard': hard, 'normal': normal}
            print(n, 'cands', len(res), 'hard', len(hard), '(one empty %d)' % sum(b['one'] for b in hard), 'normal', len(normal),
                  'stuck normal avg %.2f hard avg %.2f' % (sum(b['stuck'] for b in normal) / max(1, len(normal)), sum(b['stuck'] for b in hard) / max(1, len(hard))),
                  '%.0fs' % (time.time() - t0), flush=True)
    json.dump({n: {k: [b['raw'] + '|' + ('H' if b['hard'] else 'N') + '|%.2f' % b['stuck'] for b in v] for k, v in d.items()} for n, d in pools.items()}, open(os.path.join(root, 'pool2.json'), 'w'))
    # order: sizes mixed as before; first TEACH levels normal; after that hard and normal mixed so >= 55% are hard
    seq = order(COUNTS)
    rnd = random.Random(2026)
    left = {n: {'hard': list(d['hard']), 'normal': list(d['normal'])} for n, d in pools.items()}
    for d in left.values(): rnd.shuffle(d['hard']); d['normal'].sort(key=lambda b: b['stuck'])
    out = []; hard_run = 0
    for pos, n in enumerate(seq):
        L = left[n]
        if pos < TEACH or not L['hard']: pick = 'normal' if L['normal'] else 'hard'
        elif not L['normal']: pick = 'hard'
        else:
            # keep the share of hard boards on track, but not more than 3 hard in a row
            share = sum(b['hard'] for b in out[TEACH:]) / max(1, pos - TEACH)
            pick = 'hard' if (share < 0.6 and hard_run < 3) else 'normal'
        b = L[pick].pop(0); out.append(b)
        hard_run = hard_run + 1 if b['hard'] else 0
    dest = os.path.join(root, '..', '..', 'assets', 'levels', 'fuel-up.json')
    json.dump([b['raw'] + (' H' if b['hard'] else ' N') for b in out], open(dest, 'w'), separators=(',', ':'))
    after = out[TEACH:]
    print('levels', len(out), 'hard after teaching %.1f%%' % (100 * sum(b['hard'] for b in after) / len(after)), 'one-empty', sum(b['one'] for b in out))
    print('wrote', dest, os.path.getsize(dest), 'bytes')
