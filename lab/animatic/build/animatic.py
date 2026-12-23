#!/usr/bin/env python3
"""Build the "Threads" animatic with ffmpeg only.

usage: animatic.py VERSION ASPECT [--res master|delivery]
  VERSION: c-major (BWV 846, main) | c-minor (BWV 847, alternative)
  ASPECT : 16x9 | 9x16

Inputs live outside the repo (footage is not committed):
  $ANIMATIC_SRC/   source clips, named as in SOURCES below
  $ANIMATIC_MUSIC/ bwv846.ogg, bwv847.ogg
  $ANIMATIC_FONT   a thin serif .ttf (Cormorant Garamond Light, OFL)
Bar grids come from beats.py (see MUSIC.md); they are pasted below so a rebuild
does not need the analysis step.
"""
import hashlib, json, os, subprocess, sys

SRC = os.environ.get("ANIMATIC_SRC", "src")
MUSIC = os.environ.get("ANIMATIC_MUSIC", "music")
FONT = os.environ.get("ANIMATIC_FONT", "fonts/cg-300.ttf")
WORK = os.environ.get("ANIMATIC_WORK", "work")
FPS = 30
XF = 0.03     # audio crossfade at each musical join (s)
EARLY = 0.03  # cut audio this much before a detected downbeat so its attack is not clipped
LEAD = 0.4    # silence before the first note

# ---- sources: file, licence tag (details in SHOTLIST.md) -------------------------------
SOURCES = {
    "vela":      "eso-eso2214a.m4v",
    "iss":       "nasa-iss-aurora-2025.webm",
    "spruce":    "commons-aurora-spruce.webm",
    "braided":   "commons-braided-river.webm",
    "lava":      "commons-lava-drone.webm",
    "falls":     "commons-vøringsfossen.webm",
    "cicada":    "commons-cicada.webm",
    "warp":      "kente-warp-1426.webm",   # 1426 s into the Kente film, stream-copied
    "hands":     "kente-loom-2040.webm",   # 2040 s into the Kente film, stream-copied
    "laser":     "eso-paranal-gasparri-tl-15.m4v",
    "alma":      "commons-alma-milkyway.webm",
}

# ---- shots: source, in-point (s), crop rect for each aspect (x, y, w, h in source px; None =
# whole frame), push-in zoom start/end, per-shot exposure (eq args; hl = highlight curve) ---------------
SHOTS = {
    "cosmos":    dict(src="vela", inp=2.0, c16=None, c916=(560, 0, 405, 720), z=(1.0, 1.10),
                      eq="saturation=0.80:contrast=1.05"),
    "limb":      dict(src="iss", inp=13.0, c16=None, c916=(680, 0, 608, 1080), z=(1.0, 1.06),
                      eq="saturation=0.95:contrast=1.08:brightness=0.02"),
    "aurora":    dict(src="spruce", inp=0.8, c16=(0, 20, 1630, 917), c916=(560, 0, 562, 1000), z=(1.04, 1.0),
                      eq="saturation=0.70:contrast=1.05"),
    "braid":     dict(src="braided", inp=48.5, c16=None, c916=(420, 0, 529, 940), z=(1.0, 1.08),
                      eq="saturation=0.75:contrast=1.18:gamma=0.80:brightness=-0.04"),
    "lava":      dict(src="lava", inp=76.0, c16=None, c916=(700, 0, 608, 1080), z=(1.0, 1.04),
                      eq="saturation=0.90:contrast=1.08"),
    "veins":     dict(src="lava", inp=39.6, c16=None, c916=(656, 0, 608, 1080), z=(1.0, 1.05),
                      eq="saturation=0.90:contrast=1.10"),
    "streaks":   dict(src="falls", inp=28.9, c16=None, c916=(656, 0, 608, 1080), z=(1.0, 1.03),
                      eq="saturation=0.65:contrast=1.12:gamma=0.90"),
    "threadfall": dict(src="falls", inp=34.6, c16=None, c916=(1150, 0, 608, 1080), z=(1.0, 1.04),
                      eq="saturation=0.65:contrast=1.12:gamma=0.90"),
    "wings":     dict(src="cicada", inp=22.2, c16=None, c916=(560, 0, 608, 1080), z=(1.0, 1.04),
                      eq="saturation=0.60:contrast=1.08:gamma=0.92"),
    "warp":      dict(src="warp", inp=12.1, c16=(300, 0, 1500, 844), c916=(640, 0, 484, 860), z=(1.0, 1.05),
                      eq="saturation=0.78:contrast=1.10:gamma=0.92", hl="0/0 0.5/0.44 1/0.80"),
    "hands":     dict(src="hands", inp=2.8, c16=(380, 0, 1540, 866), c916=(900, 0, 487, 866), z=(1.0, 1.08),
                      eq="saturation=0.82:contrast=1.10:gamma=0.90", hl="0/0 0.5/0.42 1/0.78"),
    # used by the C minor alternative only
    "laser":     dict(src="laser", inp=0.1, c16=None, c916=(380, 0, 405, 720), z=(1.0, 1.06),
                      eq="saturation=0.85:contrast=1.08"),
    "galaxy":    dict(src="alma", inp=9.0, c16=None, c916=(700, 0, 608, 1080), z=(1.0, 1.06),
                      eq="saturation=0.85:contrast=1.10"),
}

# ---- music ------------------------------------------------------------------------------
# Bar-line times (s, source recording), bar 1 = index 0. From beats.py + downbeat check.
BARS_846 = [1.442, 5.732, 9.972, 14.293, 18.603, 22.858, 27.133, 31.439, 35.704, 40.034, 44.344,
            48.669, 53.029, 57.385, 61.745, 66.135, 70.495, 74.885, 79.345, 83.74, 88.095, 92.52,
            96.75, 101.005, 105.191, 109.576, 113.966, 118.381, 122.806, 127.216, 131.586,
            135.841, 140.166, 144.422]
FINAL_846 = 150.009   # onset of the closing C major chord (bar 35)
BARS_847 = [0.38, 2.83, 5.24, 7.63, 10.02, 12.39, 14.8, 17.17, 19.55, 21.93, 24.3, 26.71, 29.1,
            31.46, 33.86, 36.31, 38.76, 41.08, 43.51, 45.92, 48.31, 50.7, 53.08, 55.49, 57.89, 60.21]


def music_plan(version):
    """Returns (source file, [(src_in, src_out)], tail_fade (start,end) in output s,
    mapping list [(src_from, src_to, offset)] so out = src + offset inside each segment)."""
    if version == "c-major":
        b = BARS_846
        segs = [(b[0], b[3]),            # bars 1-3   C | Dm7/C | G7/B
                (b[19], b[24]),          # bars 20-24 C7 | Fmaj7 | F#dim7 | Abdim7 | G7
                (FINAL_846, 159.8)]      # bar 35     C (final chord, natural decay)
        return "bwv846.ogg", segs
    if version == "c-minor":
        b = BARS_847
        segs = [(b[0], b[4]),            # bars 1-4
                (b[23], 76.40),          # bar 24 into the Presto, up to its fermata
                (86.74, 101.70)]         # Allegro to the final C major chord
        return "bwv847.ogg", segs
    raise SystemExit("unknown version")


def music_map(version):
    _, segs = music_plan(version)
    out, maps = LEAD, []
    for s_in, s_out in segs:
        maps.append((s_in, s_out, out - s_in))
        out += s_out - s_in
    return maps, out


def to_out(version, src_t):
    for s_in, s_out, off in music_map(version)[0]:
        if s_in - 1e-6 <= src_t <= s_out + 1e-6:
            return round(src_t + off, 3)
    raise ValueError(src_t)


def render_music(version, total):
    f, segs = music_plan(version)
    parts, chain = [], []
    for i, (a, b) in enumerate(segs):
        start = a - EARLY - (XF if i else 0)
        end = b - EARLY if i < len(segs) - 1 else b
        parts.append(f"[0]atrim={max(0, start):.3f}:{end:.3f},asetpts=PTS-STARTPTS[s{i}]")
    cur = "s0"
    for i in range(1, len(segs)):
        chain.append(f"[{cur}][s{i}]acrossfade=d={XF}:c1=tri:c2=tri[j{i}]"); cur = f"j{i}"
    fade_st = total - 3.0
    # fixed gain to about -16 LUFS integrated, true peak stays under -1.5 dBFS (measured with ebur128)
    gain = {"c-major": 14.0, "c-minor": 3.5}[version]
    chain.append(f"[{cur}]volume={gain}dB,adelay={int(LEAD*1000)}:all=1,afade=t=out:st={fade_st:.2f}:d=2.9,apad,atrim=0:{total:.3f}[m]")
    out = f"{WORK}/music-{version}.wav"
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", f"{MUSIC}/{f}", "-filter_complex", ";".join(parts + chain),
                    "-map", "[m]", "-ar", "48000", "-ac", "2", out], check=True)
    return out


# ---- edit decision lists ----------------------------------------------------------------
def edl(version):
    """[(shot, out_start, out_end, transition_in)]; transition_in: ('cut',) or ('dissolve', d)."""
    if version == "c-major":
        b = BARS_846
        o = lambda i: to_out(version, b[i - 1])          # bar i downbeat in output time
        B3, B20, B21, B22, B23, B24 = o(3), o(20), o(21), o(22), o(23), o(24)
        bar = lambda i: (b[i] - b[i - 1])                  # bar length in source
        FIN = to_out(version, FINAL_846)
        h22, h24 = B22 + bar(22) / 2, B24 + bar(24) / 2
        q23 = [B23 + bar(23) * k / 4 for k in range(5)]
        ev = [("cosmos", 0.0, B3, ("cut",)),
              ("limb", B3, B20, ("dissolve", 1.2)),
              ("aurora", B20, B21, ("dissolve", 0.8)),
              ("braid", B21, B22, ("cut",)),
              ("lava", B22, h22, ("cut",)),
              ("veins", h22, B23, ("cut",)),
              ("streaks", q23[0], q23[2], ("cut",)),
              ("threadfall", q23[2], q23[3], ("cut",)),
              ("wings", q23[3], B24, ("cut",)),
              ("warp", B24, h24, ("cut",)),
              ("hands", h24, FIN + 2.6, ("cut",))]
        black = FIN + 2.6
        text = [("You hold the warp.", black + 0.3, black + 4.6, 0),
                ("The agent weaves the weft.", black + 1.9, black + 4.6, 1),
                ("WeftCut", black + 4.9, black + 7.2, 2)]
        return ev, text, black
    if version == "c-minor":
        b = BARS_847
        o = lambda i: to_out(version, b[i - 1])
        # Presto / Allegro have no stable grid: cut on the strongest detected onsets instead.
        P = lambda t: to_out(version, t)
        A = lambda t: to_out(version, t)
        FIN = to_out(version, 100.10)
        ev = [("cosmos", 0.0, o(3), ("cut",)),
              ("limb", o(3), P(55.49), ("dissolve", 0.8)),          # bar 24
              ("aurora", P(55.49), P(57.89), ("cut",)),             # Presto starts at bar 25
              ("braid", P(57.89), P(60.78), ("cut",)),
              ("lava", P(60.78), P(62.49), ("cut",)),
              ("veins", P(62.49), P(64.07), ("cut",)),
              ("streaks", P(64.07), P(66.43), ("cut",)),
              ("threadfall", P(66.43), P(68.94), ("cut",)),
              ("wings", P(68.94), P(72.79), ("cut",)),
              ("warp", P(72.79), A(86.74), ("cut",)),               # holds through the fermata
              ("hands", A(86.74), A(93.59), ("cut",)),              # Allegro
              ("laser", A(93.59), A(97.73), ("cut",)),
              ("galaxy", A(97.73), FIN + 1.6, ("cut",))]
        black = FIN + 1.6
        # the C minor prelude stops dead, so the lines start over the last shot
        text = [("You hold the warp.", FIN - 1.8, black + 1.0, 0),
                ("The agent weaves the weft.", FIN - 0.2, black + 1.0, 1),
                ("WeftCut", black + 1.4, black + 3.8, 2)]
        return ev, text, black
    raise SystemExit("unknown version")


# ---- rendering --------------------------------------------------------------------------
def geometry(aspect, res):
    if aspect == "16x9":
        return (1920, 1080) if res == "master" else (1280, 720)
    return (1080, 1920) if res == "master" else (720, 1280)


def render_shot(name, dur, aspect, res, tag):
    s = SHOTS[name]; W, H = geometry(aspect, res)
    rect = s["c16"] if aspect == "16x9" else s["c916"]
    vf = [f"fps={FPS}"]
    if rect: vf.append("crop={2}:{3}:{0}:{1}".format(*rect))
    vf.append(f"scale={W}:{H}:force_original_aspect_ratio=increase:flags=bicubic,crop={W}:{H}")
    z0, z1 = s["z"]
    # smooth push-in: per-frame upscale then centred crop (sub-pixel via the scaler)
    vf.append(f"scale=w='trunc({W}*({z0}+({z1}-{z0})*t/{dur:.3f})/2)*2':h=-2:eval=frame:flags=bicubic")
    vf.append(f"crop={W}:{H}:(iw-{W})/2:(ih-{H})/2")
    vf.append(f"eq={s['eq']}")
    if s.get("hl"): vf.append(f"curves=all='{s['hl']}'")
    vf.append("setsar=1,format=yuv420p")
    key = hashlib.sha1(repr((SOURCES[s["src"]], s["inp"], round(dur, 3), vf)).encode()).hexdigest()[:10]
    out = f"{WORK}/shot-{name}-{key}.mp4"
    if os.path.exists(out): return out  # same source, range and filters: reuse
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-ss", f"{s['inp']:.3f}", "-t", f"{dur + 0.1:.3f}",
                    "-i", f"{SRC}/{SOURCES[s['src']]}", "-an", "-vf", ",".join(vf), "-t", f"{dur:.3f}",
                    "-c:v", "libx264", "-preset", "veryfast", "-crf", "16", "-r", str(FPS), out], check=True)
    return out


def esc(t):
    return t.replace("\\", "\\\\").replace(":", "\\:").replace("'", "\u2019")


def build(version, aspect, res):
    tag = f"{version}-{aspect}-{res}"
    ev, text, black = edl(version)
    maps, total_music = music_map(version)
    total = round(max(total_music, text[-1][2] + 0.4), 3)
    W, H = geometry(aspect, res)
    music = render_music(version, total)
    # each shot carries the overlap of the dissolve that leads into the next one
    files, durs = [], []
    for i, (name, a, b, _) in enumerate(ev):
        nxt = ev[i + 1][3] if i + 1 < len(ev) else ("cut",)
        pad = nxt[1] / 2 if nxt[0] == "dissolve" else 0
        lead = ev[i][3][1] / 2 if ev[i][3][0] == "dissolve" else 0
        d = (b - a) + pad + lead
        files.append(render_shot(name, d, aspect, res, tag)); durs.append(d)
    inputs = sum([["-i", f] for f in files], [])
    fc, cur, cur_len = [], "0:v", durs[0]
    for i in range(1, len(files)):
        t = ev[i][3]
        if t[0] == "dissolve":
            off = cur_len - t[1]
            fc.append(f"[{cur}][{i}:v]xfade=transition=fade:duration={t[1]}:offset={off:.3f}[v{i}]")
            cur_len = cur_len + durs[i] - t[1]
        else:
            fc.append(f"[{cur}][{i}:v]concat=n=2:v=1:a=0[v{i}]")
            cur_len += durs[i]
        cur = f"v{i}"
    # grade: teal shadows / warm highlights, gentle S-curve, slight desaturation, vignette, grain
    grade = ("colorbalance=rs=-0.03:gs=0.0:bs=0.04:rm=0.01:bm=-0.01:rh=0.05:gh=0.02:bh=-0.04,"
             "curves=master='0/0 0.10/0.05 0.50/0.50 0.85/0.88 1/0.97',eq=saturation=0.92,"
             "vignette=angle=PI/5,noise=alls=3:allf=t")
    fade_in = f"fade=t=in:st=0:d=2.6"
    fade_black = f"fade=t=out:st={black - 0.9:.3f}:d=0.9"
    fc.append(f"[{cur}]{grade},{fade_in},{fade_black},tpad=stop_mode=add:stop_duration={total:.3f}:color=black,"
              f"trim=0:{total:.3f}[g]")
    post = "[g]"
    if aspect == "16x9":
        bar_h = round((H - W / 2.39) / 2)
        fc.append(f"{post}drawbox=x=0:y=0:w=iw:h={bar_h}:color=black:t=fill,"
                  f"drawbox=x=0:y=ih-{bar_h}:w=iw:h={bar_h}:color=black:t=fill[lb]"); post = "[lb]"
    # text: end card lines, thin serif, fades via alpha
    size = {0: 0.056, 1: 0.056, 2: 0.10}
    ys = {0: "(h/2)-text_h-{gap}", 1: "(h/2)+{gap}", 2: "(h-text_h)/2"}
    gap = int(H * 0.012)
    for k, (line, t0, t1, slot) in enumerate(text):
        fs = int(H * size[slot] * (1.0 if aspect == "16x9" else 0.62))
        font = FONT
        alpha = f"if(lt(t,{t0}),0,if(lt(t,{t0 + 0.7}),(t-{t0})/0.7,if(lt(t,{t1 - 0.7}),1,if(lt(t,{t1}),({t1}-t)/0.7,0))))"
        spacing = "" if slot != 2 else ""
        fc.append(f"{post}drawtext=fontfile={font}:text='{esc(line)}':fontsize={fs}:fontcolor=0xEDE6DA:"
                  f"x=(w-text_w)/2:y={ys[slot].format(gap=gap)}:alpha='{alpha}'[t{k}]"); post = f"[t{k}]"
    out_dir = os.environ.get("ANIMATIC_OUT", "out")
    os.makedirs(out_dir, exist_ok=True)
    out = f"{out_dir}/threads-{version}-{aspect}-{'1080' if res == 'master' else '720'}.mp4"
    crf = "18" if res == "master" else "23"
    subprocess.run(["ffmpeg", "-v", "error", "-y", *inputs, "-i", music, "-filter_complex", ";".join(fc),
                    "-map", post, "-map", f"{len(files)}:a", "-c:v", "libx264", "-preset", "medium", "-crf", crf,
                    "-pix_fmt", "yuv420p", "-r", str(FPS), "-c:a", "aac", "-b:a", "160k", "-movflags", "+faststart",
                    "-t", f"{total:.3f}", out], check=True)
    json.dump({"version": version, "aspect": aspect, "total": total, "edl": ev, "text": text},
              open(f"{WORK}/edl-{tag}.json", "w"), indent=1)
    print(out, total)


if __name__ == "__main__":
    version, aspect = sys.argv[1], sys.argv[2]
    res = sys.argv[4] if len(sys.argv) > 4 and sys.argv[3] == "--res" else "delivery"
    os.makedirs(WORK, exist_ok=True)
    if aspect == "plan":
        print(json.dumps(edl(version), indent=1)); print(music_map(version))
    else:
        build(version, aspect, res)
