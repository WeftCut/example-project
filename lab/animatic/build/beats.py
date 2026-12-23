#!/usr/bin/env python3
"""Dynamic-programming beat tracker (Ellis 2007) over a band-passed log-energy onset envelope.
usage: beats.py AUDIO PERIOD_S FIRST_ONSET_S [BEATS_PER_BAR=16] [ALPHA=200] [lo hi]
Prints JSON {"beats":[...], "bars":[...]} where bars are every BEATS_PER_BAR beats from the first."""
import array, json, math, subprocess, sys
src, P, first = sys.argv[1], float(sys.argv[2]), float(sys.argv[3])
bpb = int(sys.argv[4]) if len(sys.argv) > 4 else 16
alpha = float(sys.argv[5]) if len(sys.argv) > 5 else 200
lo = sys.argv[6] if len(sys.argv) > 6 else "120"; hi = sys.argv[7] if len(sys.argv) > 7 else "6000"
SR, HOP = 11025, 55  # 5 ms
raw = subprocess.run(["ffmpeg", "-v", "error", "-i", src, "-ac", "1", "-ar", str(SR), "-af", f"highpass=f={lo},lowpass=f={hi}",
                      "-f", "s16le", "-"], capture_output=True, check=True).stdout
a = array.array("h"); a.frombytes(raw)
env = []
for i in range(0, len(a) - HOP, HOP):
    s = 0
    for v in a[i:i + HOP]: s += v * v
    env.append(math.log10(1e-3 + s / HOP))
o = [0.0] + [max(0.0, env[i] - env[i - 1]) for i in range(1, len(env))]
o = [sum(o[max(0, i - 2):i + 3]) for i in range(len(o))]
m = sum(o) / len(o); sd = (sum((x - m) ** 2 for x in o) / len(o)) ** .5
o = [(x - m) / sd for x in o]
fps = SR / HOP; p = P * fps
start = int(first * fps) - 2
score = [0.0] * len(o); back = [-1] * len(o)
for t in range(len(o)):
    best, arg = -1e9, -1
    for tau in range(int(t - 2 * p), int(t - p / 2)):
        if tau < start: continue
        v = score[tau] - alpha * (math.log((t - tau) / p)) ** 2
        if v > best: best, arg = v, tau
    if t < start: score[t] = -1e9; continue
    score[t] = o[t] + (best if arg >= 0 else 0); back[t] = arg
# best end in last 2 periods of audio
end = max(range(len(o) - int(2 * p), len(o)), key=lambda t: score[t])
beats = []
t = end
while t >= 0:
    beats.append(t / fps); t = back[t]
beats.reverse()
beats = [b for b in beats if b >= first - 0.05]
print(json.dumps({"beats": [round(b, 3) for b in beats], "bars": [round(b, 3) for b in beats[::bpb]]}))
