"""Exact check that a Star Links board has ONE answer under the full game rules (trails may run beside
themselves here, unlike the rule solver's model), with a SAT solver. Loops cut off from the faces are not answers."""
from pysat.solvers import Glucose3
from pysat.card import CardEnc, EncType
from solver import nbrs

def unique(n, ends, sol, want_alt=False):
    N = n * n; K = len(ends)
    top = [0]
    def new():
        top[0] += 1; return top[0]
    x = [[new() for _ in range(K)] for _ in range(N)]
    edges = {}
    for i in range(N):
        for j in nbrs(n, i):
            if i < j: edges[(i, j)] = new()
    cls = []
    ep = {}
    for k, (a, b) in enumerate(ends): ep[a] = k; ep[b] = k
    for i in range(N):
        cls.append([x[i][k] for k in range(K)])
        for k in range(K):
            for k2 in range(k + 1, K): cls.append([-x[i][k], -x[i][k2]])
        if i in ep: cls.append([x[i][ep[i]]])
    for (i, j), e in edges.items():
        for k in range(K):
            cls.append([-e, -x[i][k], x[j][k]]); cls.append([-e, x[i][k], -x[j][k]])
    for i in range(N):
        inc = [edges[(min(i, j), max(i, j))] for j in nbrs(n, i)]
        enc = CardEnc.equals(lits=inc, bound=1 if i in ep else 2, top_id=top[0], encoding=EncType.seqcounter)
        top[0] = max(top[0], enc.nv); cls += enc.clauses
    s = Glucose3(bootstrap_with=cls)
    # block the known answer
    mine = [e for (i, j), e in edges.items() if sol[i] == sol[j] and _linked(n, sol, ends, i, j)]
    s.add_clause([-e for e in mine])
    for _ in range(300):
        if not s.solve():
            return True
        m = set(v for v in s.get_model() if v > 0)
        used = [(i, j) for (i, j), e in edges.items() if e in m]
        loop = _loops(n, used, ep)
        if not loop:
            return [next(k for k in range(K) if x[i][k] in m) for i in range(N)] if want_alt else False
        s.add_clause([-edges[ij] for ij in loop])
    return False

def _linked(n, sol, ends, i, j):
    return True  # trails in made boards never run beside themselves, so same-colour neighbours are linked

def _loops(n, used, ep):
    adj = {}
    for i, j in used:
        adj.setdefault(i, []).append(j); adj.setdefault(j, []).append(i)
    seen = set(); loops = []
    for s in adj:
        if s in seen: continue
        comp = []; st = [s]; seen.add(s)
        while st:
            v = st.pop(); comp.append(v)
            for w in adj[v]:
                if w not in seen: seen.add(w); st.append(w)
        if not any(v in ep for v in comp):
            cs = set(comp)
            loops += [(i, j) for i, j in used if i in cs]
            return loops
    return loops
