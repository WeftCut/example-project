#!/usr/bin/env python3
"""Spectrogram PNG with beat markers: specmark.py AUDIO BEATS_JSON T0 T1 OUT.png [bpb] [offset]"""
import json, subprocess, sys
src, bj, T0, T1, out = sys.argv[1], sys.argv[2], float(sys.argv[3]), float(sys.argv[4]), sys.argv[5]
bpb = int(sys.argv[6]) if len(sys.argv) > 6 else 16; off = int(sys.argv[7]) if len(sys.argv) > 7 else 0
W = 2400; beats = json.load(open(bj))["beats"]; boxes = []
for i, b in enumerate(beats):
    if T0 <= b <= T1:
        x = int((b - T0) / (T1 - T0) * W); k = (i - off) % bpb
        c, w = ("red", 4) if k == 0 else (("yellow", 2) if k == bpb // 2 else ("white@0.5", 1))
        boxes.append(f"drawbox=x={x}:y=0:w={w}:h=ih:color={c}:t=fill")
subprocess.run(["ffmpeg", "-v", "error", "-y", "-ss", str(T0), "-t", str(T1 - T0), "-i", src, "-lavfi",
                f"showspectrumpic=s={W}x500:legend=0:fscale=log:start=60:stop=1500:color=intensity," + ",".join(boxes), out], check=True)
