#!/usr/bin/env python3
"""Rank bar-line joins by harmonic continuity: cutting from the end of bar X into the start of
bar Y sounds natural when bar X sounds like bar Y-1 (the bar that normally precedes Y).
Chroma per bar (Goertzel, C2..B5, second half of each bar so the held harmony dominates).
usage: joins.py AUDIO BARS_JSON X [Y_from Y_to]"""
import array, json, math, subprocess, sys
src, bj, X = sys.argv[1], sys.argv[2], int(sys.argv[3])
bars = json.load(open(bj))["bars"]
yf = int(sys.argv[4]) if len(sys.argv) > 4 else 2; yt = int(sys.argv[5]) if len(sys.argv) > 5 else len(bars) - 1
SR = 5512
raw = subprocess.run(["ffmpeg", "-v", "error", "-i", src, "-ac", "1", "-ar", str(SR), "-f", "s16le", "-"], capture_output=True, check=True).stdout
a = array.array("h"); a.frombytes(raw)
coefs = [2 * math.cos(2 * math.pi * 65.41 * 2 ** (k / 12) / SR) for k in range(48)]
cache = {}
def chroma(n):  # bar n (1-based)
    if n in cache: return cache[n]
    t0, t1 = bars[n - 1], bars[n]
    seg = a[int((t0 + t1) / 2 * SR):int(t1 * SR)]
    out = [0.0] * 12
    for k, c in enumerate(coefs):
        s1 = s2 = 0.0
        for x in seg:
            s0 = x + c * s1 - s2; s2 = s1; s1 = s0
        out[k % 12] += math.sqrt(max(0.0, s1 * s1 + s2 * s2 - c * s1 * s2))
    nrm = math.sqrt(sum(v * v for v in out)) or 1
    cache[n] = [v / nrm for v in out]; return cache[n]
names = "C C# D Eb E F F# G Ab A Bb B".split()
cx = chroma(X)
print(f"bar {X} top pcs:", [names[i] for i in sorted(range(12), key=lambda i: -cx[i])[:4]])
res = []
for Y in range(yf, yt + 1):
    if Y - 1 == X: continue
    res.append((sum(p * q for p, q in zip(cx, chroma(Y - 1))), Y))
for s, Y in sorted(res, reverse=True)[:8]:
    cy = chroma(Y - 1)
    print(f"X={X} -> Y={Y}  sim(X, Y-1)={s:.3f}  bar {Y-1} pcs {[names[i] for i in sorted(range(12), key=lambda i: -cy[i])[:4]]}")
