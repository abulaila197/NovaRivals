"""Moon Camp hard-board grader (Yazan 2026-12-06: at least half the boards very hard).

solve_trial() plays like human.py's rules, and when no rule fits it does what a person does on a hard board: tries a
tile in their head ("if a stamp went here...") and follows the rules from there. A tile that soon leaves a sector, row
or column with nowhere to go gets an X (one TRIAL). Boards that need more than one tile tried at once are rejected
(not fair). Grades: 1-3 = human.py rules, 4 = GROUP rule, 5 = needs trials.
"""
from human import step, units, blocks


def _dead(n, reg, free, placed):
    done_s = {reg[r][c] for r, c in placed}; done_r = {r for r, _ in placed}; done_c = {c for _, c in placed}
    for kind, i, cells in units(n, reg, free):
        if cells: continue
        if (kind == 'sector' and i in done_s) or (kind == 'row' and i in done_r) or (kind == 'col' and i in done_c): continue
        return True
    return False


def _place(reg, free, placed, p):
    placed.append(p)
    return {y for y in free if not blocks(reg, p, y)}


def _contradicts(n, reg, free, placed, x, limit=40):
    """Place a stamp on x and follow the rules: True if some line/sector is left with no tile."""
    pl = list(placed); fr = _place(reg, set(free), pl, x)
    for _ in range(limit):
        if _dead(n, reg, fr, pl): return True
        if len(pl) == n: return False
        s = step(n, reg, fr, pl)
        if not s: return False
        _, _, _, put, xs = s
        for p in put:
            if p not in fr: return True
            fr = _place(reg, fr, pl, p)
        for q in xs: fr.discard(q)
    return False


def solve_trial(n, reg, sol, max_trials=6):
    """Returns (ok, grade, steps, trials, rule_level_max)."""
    free = {(r, c) for r in range(n) for c in range(n)}
    placed = []; hardest = 0; steps = 0; trials = 0
    while len(placed) < n:
        s = step(n, reg, free, placed)
        if s:
            lvl, kind, unit, put, xs = s
            hardest = max(hardest, lvl); steps += 1
            for p in put:
                assert sol[p[0]] == p[1], 'wrong placement'
                free = _place(reg, free, placed, p)
            for x in xs:
                assert sol[x[0]] != x[1], 'X on solution'
                free.discard(x)
            continue
        if trials >= max_trials: return False, 0, steps, trials, hardest
        hit = None
        for x in sorted(free):
            if _contradicts(n, reg, free, placed, x):
                hit = x; break
        if hit is None: return False, 0, steps, trials, hardest
        assert sol[hit[0]] != hit[1], 'trial X on solution'
        free.discard(hit); trials += 1; steps += 1
    grade = 5 if trials else hardest
    return True, grade, steps, trials, hardest
