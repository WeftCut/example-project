#!/usr/bin/env python3
"""Check which sixteenth offset is the bar downbeat: harmony changes at bar lines, so the
pitch-class profile (Goertzel, C4..B5) differs most between the window before and after the
true downbeat. usage: downbeat_check.py AUDIO BEATS_JSON [beats_per_bar=16] [last_bar=32]"""
import array, json, math, subprocess, sys
src, bj = sys.argv[1], sys.argv[2]
bpb = int(sys.argv[3]) if len(sys.argv) > 3 else 16
last = int(sys.argv[4]) if len(sys.argv) > 4 else 32
SR = 11025
raw = subprocess.run(["ffmpeg", "-v", "error", "-i", src, "-ac", "1", "-ar", str(SR), "-f", "s16le", "-"], capture_output=True, check=True).stdout
a = array.array("h"); a.frombytes(raw)
BASE = float(sys.argv[6]) if len(sys.argv) > 6 else 261.63  # lowest pitch measured (Hz); 24 semitones up
freqs = [BASE * 2 ** (k / 12) for k in range(24)]
coefs = [2 * math.cos(2 * math.pi * f / SR) for f in freqs]
def chroma(t0, t1):
    i0, i1 = int(t0 * SR), int(t1 * SR)
    seg = a[i0:i1]; n = len(seg)
    out = [0.0] * 12
    for k, c in enumerate(coefs):
        s1 = s2 = 0.0
        for x in seg:
            s0 = x + c * s1 - s2; s2 = s1; s1 = s0
        out[k % 12] += math.sqrt(max(0.0, s1 * s1 + s2 * s2 - c * s1 * s2)) / n
    norm = math.sqrt(sum(v * v for v in out)) or 1
    return [v / norm for v in out]
beats = json.load(open(bj))["beats"]
nb = min(len(beats) - 2, last * bpb)
W = float(sys.argv[5]) if len(sys.argv) > 5 else 0.5  # window each side (s), ~2 subdivisions
score = [0.0] * bpb; cnt = [0] * bpb
for i in range(1, nb):
    t = beats[i]
    if t - W < 0: continue
    pre, post = chroma(t - W, t - 0.02), chroma(t + 0.02, t + W)
    nov = 1 - sum(p * q for p, q in zip(pre, post))
    score[i % bpb] += nov; cnt[i % bpb] += 1
for k in range(bpb): print(k, round(score[k] / max(1, cnt[k]), 4))
