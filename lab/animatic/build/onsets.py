#!/usr/bin/env python3
"""Band-limited onset detection with ffmpeg + stdlib only.
usage: onsets.py AUDIO [lo_hz] [hi_hz] [min_gap_s]
Prints onset times (s) one per line with strength. Envelope: log RMS per 10 ms hop of the
band-passed signal; onset = positive first difference above an adaptive threshold."""
import array, math, subprocess, sys
src = sys.argv[1]
lo = float(sys.argv[2]) if len(sys.argv) > 2 else 30
hi = float(sys.argv[3]) if len(sys.argv) > 3 else 5000
gap = float(sys.argv[4]) if len(sys.argv) > 4 else 0.12
SR, HOP = 11025, 110  # ~10 ms
raw = subprocess.run(["ffmpeg", "-v", "error", "-i", src, "-ac", "1", "-ar", str(SR),
                      "-af", f"highpass=f={lo},lowpass=f={hi}", "-f", "s16le", "-"],
                     capture_output=True, check=True).stdout
a = array.array("h"); a.frombytes(raw)
env = []
for i in range(0, len(a) - HOP, HOP):
    s = 0
    for v in a[i:i + HOP]: s += v * v
    env.append(math.log10(1e-3 + s / HOP))
d = [max(0.0, env[i] - env[i - 1]) for i in range(1, len(env))]
# smooth diff over 3 hops (onset rise spans a few hops)
d = [sum(d[max(0, i - 1):i + 2]) for i in range(len(d))]
W = 150  # 1.5 s adaptive window
out, last = [], -1e9
for i in range(1, len(d) - 1):
    lo_i, hi_i = max(0, i - W), min(len(d), i + W)
    win = d[lo_i:hi_i]; mean = sum(win) / len(win)
    if d[i] >= d[i - 1] and d[i] > d[i + 1] and d[i] > mean * 2.2 and d[i] > 0.15:
        t = (i + 1) * HOP / SR
        if t - last >= gap:
            out.append((t, d[i])); last = t
        elif d[i] > out[-1][1]:
            out[-1] = (t, d[i]); last = t
for t, s in out: print(f"{t:.3f} {s:.2f}")
