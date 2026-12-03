"""Nova Rivals sound set, made in code (no samples, no licences). Two styles for the preview:
A "Glass stars": soft bell and crystal tones that fade into space.
B "Retro radar": soft filtered blips and sweeps, like a spaceship console.
Usage: python3 tools/sounds/synth.py OUT_DIR  ->  OUT_DIR/a/<id>.wav and OUT_DIR/b/<id>.wav
"""
import sys, os, wave
import numpy as np

SR = 44100
rng = np.random.default_rng(7)


def t_(d):
    return np.arange(int(SR * d)) / SR


def env(n, a=0.004, d=0.3, curve=5.0):
    """attack a s, then exponential fade over the rest"""
    t = np.arange(n) / SR
    e = np.exp(-curve * np.maximum(t - a, 0) / max(d, 1e-3))
    e[t < a] = t[t < a] / a
    return e


def fade_out(x, s=0.02):
    n = min(len(x), int(SR * s))
    x[-n:] *= np.linspace(1, 0, n)
    return x


def lowpass(x, cut):
    X = np.fft.rfft(x)
    f = np.fft.rfftfreq(len(x), 1 / SR)
    X *= 1 / np.sqrt(1 + (f / cut) ** 4)
    return np.fft.irfft(X, len(x))


def mix(*parts, length=None):
    n = length or max(len(p[1]) + int(p[0] * SR) for p in parts)
    out = np.zeros(n)
    for start, x in parts:
        i = int(start * SR)
        seg = x[: max(0, n - i)]
        out[i : i + len(seg)] += seg
    return out


def space(x, wet=0.25, tail=0.6):
    """small echo room: a few feedback delays (spacey tail)"""
    out = np.concatenate([x, np.zeros(int(SR * tail))])
    for ms, g in ((53, 0.5), (89, 0.42), (131, 0.35), (197, 0.28)):
        d = int(SR * ms / 1000)
        buf = np.zeros_like(out)
        buf[d:] = out[:-d] * g
        for _ in range(3):
            buf[d:] += buf[:-d] * g * 0.6
        out = out + buf * wet
    return lowpass(out, 6500)


# ---------- style A: glass stars ----------
def bell(f, d=0.6, amp=1.0, bright=1.0):
    n = int(SR * d)
    t = np.arange(n) / SR
    parts = [(1, 1.0, 1.0), (2.76, 0.45 * bright, 0.55), (5.40, 0.22 * bright, 0.35), (8.93, 0.1 * bright, 0.22)]
    x = np.zeros(n)
    for r, a, dk in parts:
        x += a * np.sin(2 * np.pi * f * r * t) * env(n, 0.002, d * dk)
    return x * amp


def glass_sweep(f0, f1, d, amp=0.5):
    t = t_(d)
    f = f0 * (f1 / f0) ** (t / d)
    ph = 2 * np.pi * np.cumsum(f) / SR
    x = np.sin(ph) + 0.25 * np.sin(2 * ph)
    return x * np.sin(np.pi * t / d) ** 2 * amp


def shimmer(d, amp=0.25, f=5200):
    n = int(SR * d)
    x = sum(np.sin(2 * np.pi * (f + k * 340) * t_(d) + rng.uniform(0, 6)) * rng.uniform(0.4, 1) for k in range(5))
    am = 0.5 + 0.5 * np.sin(2 * np.pi * 23 * t_(d))
    return x * am * env(n, 0.03, d, 3) * amp / 5


def A():
    s = {}
    s['tap'] = bell(1568, 0.18, 0.5, 0.6)
    s['sheet_open'] = glass_sweep(500, 1400, 0.28, 0.35) + mix((0.16, bell(2093, 0.4, 0.25)), length=int(0.28 * SR))
    s['sheet_close'] = glass_sweep(1300, 450, 0.24, 0.32)
    s['page'] = glass_sweep(700, 1900, 0.22, 0.22) + shimmer(0.22, 0.15)
    s['toggle_on'] = mix((0, bell(1318, 0.2, 0.4, 0.5)), (0.05, bell(1976, 0.25, 0.35, 0.5)))
    s['toggle_off'] = mix((0, bell(1976, 0.2, 0.35, 0.5)), (0.05, bell(1318, 0.25, 0.35, 0.5)))
    t = t_(2.2)
    hum = (np.sin(2 * np.pi * 220 * t) + 0.5 * np.sin(2 * np.pi * 330.7 * t) + 0.3 * np.sin(2 * np.pi * 441.3 * t)) * (0.6 + 0.4 * np.sin(2 * np.pi * 0.9 * t))
    hum *= np.minimum(1, t / 0.4) * np.clip((2.2 - t) / 1.0, 0, 1) * 0.18
    s['loading'] = hum + shimmer(2.2, 0.08, 3800)
    s['error'] = mix((0, bell(392, 0.35, 0.6, 0.3)), (0.08, bell(370, 0.4, 0.5, 0.3)))
    s['spark_gain'] = mix(*[(i * 0.05, bell(f, 0.5, 0.35)) for i, f in enumerate([1568, 2093, 2637, 3136])], (0, shimmer(0.5, 0.2)))
    s['spark_spend'] = mix((0, bell(1760, 0.25, 0.35)), (0.06, bell(1319, 0.3, 0.3)))
    s['box_open'] = mix((0, glass_sweep(300, 900, 0.3, 0.3)), (0.25, bell(1047, 0.9, 0.4)), (0.3, bell(1568, 0.9, 0.3)), (0.35, bell(2093, 0.9, 0.25)), (0.25, shimmer(0.8, 0.25)))
    s['piece'] = mix((0, bell(2349, 0.5, 0.4)), (0.07, bell(3136, 0.5, 0.3)))
    s['mission'] = mix(*[(i * 0.09, bell(f, 0.8, 0.35)) for i, f in enumerate([1047, 1319, 1568, 2093])])
    s['unlock'] = mix((0, glass_sweep(200, 800, 0.5, 0.25)), *[(0.4 + i * 0.07, bell(f, 1.2, 0.3)) for i, f in enumerate([784, 1047, 1319, 1568, 2093])], (0.4, shimmer(1.2, 0.3)))
    s['league_up'] = mix(*[(i * 0.12, bell(f, 1.0, 0.4)) for i, f in enumerate([784, 988, 1175, 1568])], (0.36, shimmer(1.0, 0.25)))
    s['count'] = bell(1175, 0.3, 0.45, 0.5)
    s['go'] = mix((0, bell(1760, 0.7, 0.5)), (0, bell(2637, 0.7, 0.3)))
    s['rival_fx'] = mix(*[(i * 0.11, bell(f, 0.35, 0.4, 1.4)) for i, f in enumerate([622, 587, 622, 554])])
    s['round_win'] = mix(*[(i * 0.08, bell(f, 0.9, 0.35)) for i, f in enumerate([1319, 1568, 1976, 2637])])
    s['round_lose'] = mix(*[(i * 0.14, bell(f, 0.7, 0.35, 0.5)) for i, f in enumerate([784, 698, 587])])
    s['link_blip'] = mix(*[(i * 0.14, bell(880 * 2 ** (i * 2 / 12), 0.25, 0.35, 0.5)) for i in range(4)])
    s['match_pop'] = mix(*[(i * 0.18, mix((0, bell(1319 * 2 ** (i * 3 / 12), 0.3, 0.4, 0.8)), (0, shimmer(0.15, 0.1)))) for i in range(3)])
    s['jump'] = glass_sweep(500, 1500, 0.18, 0.35)
    s['land'] = bell(523, 0.25, 0.4, 0.4)
    s['pipe_click'] = bell(2637, 0.08, 0.4, 0.3)
    s['power_on'] = mix((0, glass_sweep(150, 600, 0.5, 0.3)), (0.4, bell(1047, 1.0, 0.35)), (0.4, bell(1568, 1.0, 0.25)))
    tt = t_(0.7)
    s['pour'] = lowpass(rng.normal(0, 1, len(tt)), 2500) * np.sin(np.pi * tt / 0.7) * 0.12 + glass_sweep(400, 1200, 0.7, 0.15)
    s['step'] = bell(1975, 0.12, 0.3, 0.3)
    s['reach_chime'] = mix((0, bell(1568, 0.6, 0.4)), (0.06, bell(2349, 0.6, 0.3)))
    return {k: space(v, 0.3, 0.5) for k, v in s.items()}


# ---------- style B: retro radar ----------
# B2 (Yazan 2026-12-03: Retro radar, much quieter and less sharp): one octave lower, rounded wave instead of a
# square, nothing above ~1.5 kHz, soft starts
SOFT = {'on': False, 'pitch': 0.5, 'cut': 1500, 'a': 0.012}


def wave_(ph, duty):
    if SOFT['on']:
        return np.tanh(1.6 * np.sin(2 * np.pi * ph)) / np.tanh(1.6)
    return np.where(ph % 1 < duty, 1.0, -1.0)


def pulse(f, d, duty=0.35, amp=0.5, cut=3000, a=0.003, dk=None):
    t = t_(d)
    if SOFT['on']:
        f, cut, a = f * SOFT['pitch'], min(cut, SOFT['cut']), max(a, SOFT['a'])
    x = wave_(f * t, duty)
    return lowpass(x, cut) * env(len(t), a, dk or d, 4) * amp


def sweep_sq(f0, f1, d, amp=0.4, cut=2600, duty=0.4):
    t = t_(d)
    if SOFT['on']:
        f0, f1, cut = f0 * SOFT['pitch'], f1 * SOFT['pitch'], min(cut, SOFT['cut'])
    f = f0 * (f1 / f0) ** (t / d)
    ph = np.cumsum(f) / SR
    x = wave_(ph, duty)
    return lowpass(x, cut) * np.sin(np.pi * t / d) ** 0.7 * amp


def ping(f, d=0.6, amp=0.5):
    t = t_(d)
    if SOFT['on']:
        f = f * SOFT['pitch']
    x = np.sin(2 * np.pi * f * t) * np.exp(-6 * t / d) + 0.3 * np.sin(2 * np.pi * f * 2 * t) * np.exp(-12 * t / d)
    return x * amp


def echo(x, ms=140, g=0.35, n=3):
    out = np.concatenate([x, np.zeros(int(SR * ms / 1000 * n))])
    d = int(SR * ms / 1000)
    for i in range(1, n + 1):
        out[d * i : d * i + len(x)] += x * g ** i
    return out


def B():
    s = {}
    s['tap'] = pulse(1046, 0.05, amp=0.35, cut=2400)
    s['sheet_open'] = sweep_sq(300, 1200, 0.2, 0.3)
    s['sheet_close'] = sweep_sq(1100, 280, 0.18, 0.28)
    s['page'] = sweep_sq(500, 1500, 0.14, 0.22, cut=2000)
    s['toggle_on'] = mix((0, pulse(784, 0.05, amp=0.3)), (0.06, pulse(1175, 0.07, amp=0.3)))
    s['toggle_off'] = mix((0, pulse(1175, 0.05, amp=0.3)), (0.06, pulse(784, 0.07, amp=0.3)))
    t = t_(2.2)
    ph = np.cumsum((220 if SOFT['on'] else 110) + 6 * np.sin(2 * np.pi * 0.5 * t)) / SR
    hum = lowpass(np.where(ph % 1 < 0.5, 1.0, -1.0), 500) * 0.12
    sweep = np.zeros_like(t)
    for st in (0.1, 0.8, 1.5):
        seg = ping(880, 0.6, 0.18)
        i = int(st * SR)
        sweep[i : i + len(seg)] += seg[: len(sweep) - i]
    s['loading'] = (hum + sweep) * np.minimum(1, t / 0.3) * np.clip((2.2 - t) / 1.0, 0, 1)
    # loading v2 options (Yazan 2026-12-03 disliked the hum + pings):
    # 1 "warm up": one smooth rising sweep, like a console powering on, fading out
    s['loading_1'] = mix((0, sweep_sq(220, 660, 1.1, 0.3, 1400)), (0.9, ping(1320, 0.5, 0.2)))
    # 2 "three dots": three soft blips going up, then a tiny ping (like ... done)
    # loading v3 (Yazan: "like space noise"): soft filtered noise, no tones
    tl = t_(2.0)
    def band(x, lo, hi):
        X = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR)
        X *= 1 / np.sqrt(1 + (lo / np.maximum(f, 1)) ** 4) / np.sqrt(1 + (f / hi) ** 4)
        return np.fft.irfft(X, len(x))
    swell = np.sin(np.pi * np.clip(tl / 2.0, 0, 1)) ** 1.5
    # 3 "solar wind": a breathy whoosh that swells and fades, slowly drifting brighter
    w = band(rng.normal(0, 1, len(tl)), 300, 900) * (0.6 + 0.4 * np.sin(2 * np.pi * 0.7 * tl)) + band(rng.normal(0, 1, len(tl)), 900, 1500) * np.clip(tl / 2.0, 0, 1) * 0.5
    s['loading_3'] = w * swell * 0.4
    # 4 "far radio": soft space static with slow sweeps, like a signal from far away
    st = band(rng.normal(0, 1, len(tl)), 500, 1400) * (0.5 + 0.5 * np.sin(2 * np.pi * 1.6 * tl) ** 2)
    sw = sweep_sq(300, 520, 2.0, 0.12, 900)
    s['loading_4'] = (st * 0.35 + sw) * swell
    s['loading_2'] = mix(*[(i * 0.22, pulse(f, 0.09, amp=0.3)) for i, f in enumerate([660, 784, 988])], (0.7, ping(1976, 0.45, 0.22)))
    s['error'] = mix((0, pulse(220, 0.12, 0.5, 0.4, 1200)), (0.14, pulse(196, 0.16, 0.5, 0.4, 1200)))
    s['spark_gain'] = mix(*[(i * 0.045, pulse(f, 0.06, amp=0.3)) for i, f in enumerate([1046, 1318, 1568, 2093])])
    s['spark_spend'] = mix((0, pulse(1318, 0.05, amp=0.3)), (0.06, pulse(880, 0.08, amp=0.3)))
    s['box_open'] = mix((0, sweep_sq(150, 700, 0.3, 0.3)), *[(0.28 + i * 0.06, pulse(f, 0.1, amp=0.3)) for i, f in enumerate([784, 1046, 1318, 1568, 2093])])
    s['piece'] = echo(ping(1760, 0.3, 0.4), 110, 0.3, 2)
    s['mission'] = mix(*[(i * 0.08, pulse(f, 0.12, amp=0.3)) for i, f in enumerate([784, 988, 1175, 1568])])
    s['unlock'] = mix((0, sweep_sq(100, 900, 0.5, 0.25)), *[(0.45 + i * 0.07, pulse(f, 0.14, amp=0.28)) for i, f in enumerate([523, 659, 784, 1046, 1318])], (0.8, echo(ping(2093, 0.5, 0.3), 120, 0.3, 2)))
    s['league_up'] = mix(*[(i * 0.11, pulse(f, 0.16, amp=0.3)) for i, f in enumerate([523, 659, 784, 1046])], (0.44, pulse(1046, 0.4, amp=0.3, dk=0.4)))
    s['count'] = pulse(880, 0.09, amp=0.35)
    s['go'] = pulse(1760, 0.3, amp=0.35, dk=0.3)
    s['rival_fx'] = mix(*[(i * 0.12, sweep_sq(700, 500, 0.1, 0.3, 1800)) for i in range(4)])
    s['round_win'] = mix(*[(i * 0.07, pulse(f, 0.12, amp=0.3)) for i, f in enumerate([1046, 1318, 1568, 2093])])
    s['round_lose'] = mix(*[(i * 0.13, pulse(f, 0.16, amp=0.3, cut=1600)) for i, f in enumerate([523, 440, 349])])
    s['link_blip'] = mix(*[(i * 0.12, pulse(660 * 2 ** (i * 2 / 12), 0.06, amp=0.3)) for i in range(4)])
    s['match_pop'] = mix(*[(i * 0.16, sweep_sq(900 * 2 ** (i * 3 / 12), 1800 * 2 ** (i * 3 / 12), 0.06, 0.32)) for i in range(3)])
    s['jump'] = sweep_sq(300, 900, 0.14, 0.32)
    s['land'] = pulse(160, 0.08, 0.5, 0.4, 900)
    s['pipe_click'] = pulse(1600, 0.025, amp=0.3, cut=3000)
    s['power_on'] = mix((0, sweep_sq(80, 500, 0.45, 0.28, 1500)), (0.42, echo(ping(1046, 0.6, 0.35), 130, 0.3, 2)))
    tt = t_(0.6)
    gl = np.zeros_like(tt)
    for i in range(10):
        st = i * 0.055
        seg = sweep_sq(500 + i * 60, 900 + i * 60, 0.05, 0.2, 2200)
        j = int(st * SR)
        gl[j : j + len(seg)] += seg[: len(gl) - j]
    s['pour'] = gl
    s['step'] = pulse(1318, 0.035, amp=0.28)
    s['reach_chime'] = mix((0, pulse(1568, 0.08, amp=0.3)), (0.08, echo(ping(2093, 0.4, 0.35), 110, 0.3, 2)))
    return {k: echo(v, 90, 0.18, 2) for k, v in s.items()}


# v3 (Yazan 2026-12-03): sounds that went too deep for a phone speaker keep a higher pitch
B2_PITCH = {'land': 1.5, 'error': 1.0, 'round_lose': 1.0}


def B2():
    SOFT['on'] = True
    try:
        out = B()
        for k, pitch in B2_PITCH.items():
            SOFT['pitch'] = pitch
            out[k] = B()[k]
        SOFT['pitch'] = 0.5
        return {k: lowpass(v, SOFT['cut']) for k, v in out.items()}
    finally:
        SOFT['on'] = False
        SOFT['pitch'] = 0.5


def phone_loudness(x):
    """loudness as a phone speaker plays it: cut below ~350 Hz, loudest 50 ms window (RMS, dB)"""
    X = np.fft.rfft(x)
    f = np.fft.rfftfreq(len(x), 1 / SR)
    X *= 1 / np.sqrt(1 + (350 / np.maximum(f, 1)) ** 4)
    y = np.fft.irfft(X, len(x))
    n = int(0.05 * SR)
    r = max(np.sqrt(np.mean(y[i : i + n] ** 2)) for i in range(0, max(1, len(y) - n), n // 2))
    return 20 * np.log10(r + 1e-9)


def match(sounds, target_db):
    """every sound to the same phone loudness; peaks stay under 0.9"""
    out = {}
    for k, x in sounds.items():
        x = np.asarray(x, dtype=float)
        x = x * 10 ** ((target_db - phone_loudness(x)) / 20)
        peak = np.max(np.abs(x))
        if peak > 0.9:
            x = x / peak * 0.9  # never clip: a deep sound may end a little under the target
        out[k] = x
    return out


def save(path, x, level=0.7):
    x = fade_out(np.asarray(x, dtype=float))
    if level is not None:
        peak = np.max(np.abs(x)) or 1
        x = x / peak * level  # peak level (first previews); None = already loudness-matched
    data = (x * 32767).astype('<i2').tobytes()
    with wave.open(path, 'wb') as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes(data)


if __name__ == '__main__':
    out = sys.argv[1]
    sets = {'a': (A(), 0.7), 'b': (B(), 0.7), 'b2': (B2(), 0.35)}
    # b3 = the chosen style (Retro radar, soft): 70% of the first preview's loudness, every sound matched on a
    # phone speaker. Target = median phone loudness of v1 (peak 0.7) minus 3 dB (70%).
    v1 = [phone_loudness(np.asarray(x) / (np.max(np.abs(x)) or 1) * 0.7) for x in sets['b'][0].values()]
    sets['b3'] = (match(B2(), float(np.median(v1)) + 20 * np.log10(0.7)), None)
    for name, (sounds, level) in sets.items():
        os.makedirs(f'{out}/{name}', exist_ok=True)
        for k, v in sounds.items():
            save(f'{out}/{name}/{k}.wav', v, level)
    print('ok')
