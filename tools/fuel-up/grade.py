"""Fuel Up board grader (Yazan 2026-12-06: at least half the boards must need thinking or helpers).

A "casual player" pours without planning: it prefers pours that put a colour on the same colour, sometimes uses an
empty capsule, never undoes. naive_rate() = how often it clears the board within the free pours (made solution +25%).
High = easy (any pour works), low = the board has traps that only planning avoids."""
import math
import random
from make import moves, apply, done, top_run, CAP


def naive_rate(tubes, best, runs=120, seed=1, limit=None):
    limit = limit or math.ceil(best * 1.25)
    r = random.Random(seed)
    win = 0
    for _ in range(runs):
        st = tuple(tubes)
        for _p in range(limit):
            ms = moves(st)
            if not ms: break
            w = []
            for i, j, m in ms:
                b = st[j]
                if b:
                    w.append(4.0)
                else:
                    w.append(1.0)
            i, j, m = r.choices(ms, w)[0]
            st = apply(st, i, j, m)
            if all(not t or done(t) for t in st): break
        if all(not t or done(t) for t in st): win += 1
    return win / runs


def stuck_rate(tubes, runs=120, seed=1):
    """How often the casual player paints itself into a corner (no pour left, or going round in circles)."""
    return 1 - naive_rate(tubes, 1, runs, seed, limit=300)
