"""Star Links bridges (Yazan 2026-12-13, Free play from level 25): on a made board, a tile where one trail goes
straight through becomes a bridge when the two tiles across it (the other way) are faces of two other trails. Those
two trails join over the bridge into one, so every tile stays used and the board keeps one answer, checked with a SAT
solver on the bridge rules (a bridge carries one trail each way, never the same trail twice, and both ways are used).
Writes assets/levels/star-links-bridges.json: { "<board index>": [bridge tile, ...] } in the board's own tile order
(the app turns it with the board). Run: python3 tools/star-links/bridges.py
"""
import json, os, random, sys
from pysat.solvers import Glucose3
from pysat.card import CardEnc, EncType

HERE = os.path.dirname(os.path.abspath(__file__))
RAW = json.load(open(os.path.join(HERE, '../../assets/levels/star-links.json')))
FROM = 24  # board index of level 25


def nb(n, i):
    r, c = divmod(i, n)
    return [j for j, ok in ((i - n, r > 0), (i + n, r < n - 1), (i - 1, c > 0), (i + 1, c < n - 1)) if ok]


def parse(ans):
    n = round(len(ans) ** 0.5)
    sol = [ord(ch) - 97 for ch in ans]
    K = max(sol) + 1
    paths = []
    for k in range(K):
        cells = [i for i in range(n * n) if sol[i] == k]
        tips = [i for i in cells if sum(sol[j] == k for j in nb(n, i)) == 1]
        a = min(tips); b = max(tips)
        p = [a]; prev = -1
        while p[-1] != b:
            cur = p[-1]
            nxt = next(j for j in nb(n, cur) if sol[j] == k and j != prev)
            prev = cur; p.append(nxt)
        paths.append(p)
    return n, paths


def merge(n, paths, T):
    """Bridge at T: the trail through T goes straight; the faces across T (the other way) join. None if not possible."""
    r, c = divmod(T, n)
    if r in (0, n - 1) or c in (0, n - 1):
        return None
    A = next(k for k, p in enumerate(paths) if T in p)
    p = paths[A]; i = p.index(T)
    if i in (0, len(p) - 1):
        return None
    a, b = p[i - 1], p[i + 1]
    if a + b != 2 * T:
        return None  # not straight
    vert = abs(a - b) == 2 * n
    P, Q = (T - 1, T + 1) if vert else (T - n, T + n)
    ends = {}
    for k, q in enumerate(paths):
        ends[q[0]] = k; ends[q[-1]] = k
    if P not in ends or Q not in ends:
        return None
    B, C = ends[P], ends[Q]
    if B == C or A in (B, C):
        return None
    pb = paths[B] if paths[B][-1] == P else paths[B][::-1]
    pc = paths[C] if paths[C][0] == Q else paths[C][::-1]
    joined = pb + [T] + pc
    out = [q for k, q in enumerate(paths) if k not in (B, C)] + [joined]
    return out


def unique(n, paths, bridges):
    """One answer under the bridge rules? Nodes: plain tiles, and per bridge an across node and a down node."""
    N = n * n
    bset = set(bridges)
    nodes = [i for i in range(N) if i not in bset] + [('h', b) for b in bridges] + [('v', b) for b in bridges]
    idx = {v: j for j, v in enumerate(nodes)}
    adj = set()
    for i in range(N):
        if i in bset:
            continue
        for j in nb(n, i):
            if j in bset:
                kind = 'h' if abs(i - j) == 1 else 'v'
                adj.add(tuple(sorted((idx[i], idx[(kind, j)]))))
            else:
                adj.add(tuple(sorted((idx[i], idx[j]))))
    K = len(paths)
    ep = {}
    for k, p in enumerate(paths):
        ep[idx[p[0]]] = k; ep[idx[p[-1]]] = k
    top = [0]
    def new():
        top[0] += 1; return top[0]
    M = len(nodes)
    x = [[new() for _ in range(K)] for _ in range(M)]
    ev = {e: new() for e in adj}
    cls = []
    for v in range(M):
        cls.append([x[v][k] for k in range(K)])
        for k in range(K):
            for k2 in range(k + 1, K):
                cls.append([-x[v][k], -x[v][k2]])
        if v in ep:
            cls.append([x[v][ep[v]]])
    for (i, j), e in ev.items():
        for k in range(K):
            cls.append([-e, -x[i][k], x[j][k]]); cls.append([-e, x[i][k], -x[j][k]])
    inc = {v: [] for v in range(M)}
    for (i, j), e in ev.items():
        inc[i].append(e); inc[j].append(e)
    for v in range(M):
        enc = CardEnc.equals(lits=inc[v], bound=1 if v in ep else 2, top_id=top[0], encoding=EncType.seqcounter)
        top[0] = max(top[0], enc.nv); cls += enc.clauses
    for b in bridges:  # never the same trail both ways
        h, w = idx[('h', b)], idx[('v', b)]
        for k in range(K):
            cls.append([-x[h][k], -x[w][k]])
    s = Glucose3(bootstrap_with=cls)
    def node_in(p, t):
        c = p[t]
        if c in bset:
            return idx[('h' if abs(p[t - 1] - c) == 1 else 'v', c)]
        return idx[c]
    mine = [ev[tuple(sorted((node_in(p, t), node_in(p, t + 1))))] for p in paths for t in range(len(p) - 1)]
    s.add_clause([-e for e in mine])
    for _ in range(400):
        if not s.solve():
            s.delete(); return True
        m = set(v for v in s.get_model() if v > 0)
        used = [e for e, v in ev.items() if v in m]
        g = {}
        for i, j in used:
            g.setdefault(i, []).append(j); g.setdefault(j, []).append(i)
        seen = set(); loop = None
        for st in g:
            if st in seen:
                continue
            comp = []; stack = [st]; seen.add(st)
            while stack:
                v = stack.pop(); comp.append(v)
                for w in g[v]:
                    if w not in seen:
                        seen.add(w); stack.append(w)
            if not any(v in ep for v in comp):
                cs = set(comp); loop = [ev[e] for e in used if e[0] in cs]; break
        if not loop:
            s.delete(); return False
        s.add_clause([-e for e in loop])
    s.delete(); return False


def main():
    out = {}
    rnd = random.Random(2026_12_13)
    for bi in range(FROM, len(RAW)):
        n, paths = parse(RAW[bi].split(' ')[0])
        cand = list(range(n * n)); rnd.shuffle(cand)
        bridges = []
        for T in cand:
            if len(bridges) >= (2 if n >= 11 else 1):
                break
            if any(abs(T // n - b // n) + abs(T % n - b % n) < 2 for b in bridges):
                continue
            nxt = merge(n, paths, T)
            if nxt is None or len(nxt) < 3:
                continue
            if unique(n, nxt, bridges + [T]):
                paths = nxt; bridges.append(T)
        if bridges:
            out[str(bi)] = bridges
        print(bi, n, bridges, file=sys.stderr, flush=True)
    path = os.path.join(HERE, '../../assets/levels/star-links-bridges.json')
    json.dump(out, open(path, 'w'), separators=(',', ':'))
    print(len(out), 'boards with bridges of', len(RAW) - FROM)


if __name__ == '__main__':
    main()
