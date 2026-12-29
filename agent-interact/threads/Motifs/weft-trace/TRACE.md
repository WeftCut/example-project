# Weft Trace

The agent's voice in Threads v3: a thin, precise electronic line on an overlay
track, in the WeftCut accent blue. Transparent, 1920×1080,
Canvas 2D, no vendored libraries.

## Look

- **Line.** A 1.6 px core (the colour lifted 62 % toward white) inside a tight
  3 px-wider inner glow, a 12 px glow and a faint 34 px bloom, all in `color`
  and added as light. Under it sits a faint dark keyline (core + 7 px at 36 %,
  core + 16 px at 8 %). On snow, white water or sky the keyline is what separates the
  light from the picture; on dark footage you can't see it.
- **Scanning head.** A white point in a core-coloured spark, a short playhead
  bar across the line, and a comet behind it (the last ~90 px run up to 2.3×
  brightness). In `draw` mode the newly drawn line also keeps an afterglow
  over its last ~400 px. The head sits on a soft dark disc so it shows over
  bright footage. It is motion blurred: drawn at 8 sub-frame times within
  ±0.45 frame.
- **Nodes.** Keyframe diamonds (14 px) on the first lane, 5 px dots on the
  others, at every path point that is not on a frame edge. Each pops on
  (overshoot over 0.2 s, ring out to 30 px) as the head reaches it. In `pass`
  each fades out as the tail leaves it.
- **Ticks.** `ticks` short perpendicular marks spread evenly between the first
  and last path point, every fourth one longer, on the outer side of the
  outermost lane. Each appears as the head passes it.
- **Lanes.** 1–3 parallel copies `lane_gap_px` apart (3 lanes: centre, left,
  right). The centre lane leads and the others follow 0.07 s apart (plus up
  to 0.02 s of seeded jitter), which reads as tracks laid one after another.
  In `circuit` style, corners stay concentric.
- **Beats.** At each time in `beats` the light kicks: a 20 ms attack and a
  0.13 s decay. Line brightness rises up to 1.7× and the glow widens by up to
  40 %, nodes and ticks brighten, diamonds fill and grow 25 %, and each node
  sends out a small ring.

Every frame is a closed-form function of t. Randomness (lane jitter, hold
scan phase) comes from `ctx.random('weft-trace:' + seed)`.

## Props

| Prop | Default | What it does |
| --- | --- | --- |
| `duration_s` | 4 | Layer length (s). `ctx.duration`; set it to the layer's length. |
| `path` | `0,0.70 0.30,0.52 0.62,0.58 1,0.36` | 2–8 points `x,y` in 0..1 frame coordinates (0,0 top-left), separated by spaces or `;`. An end point on an edge (≤ 0.02 or ≥ 0.98) is extended 200 px off-frame, so the line enters or leaves cleanly. |
| `path_end` | `""` | Optional path for the end of the layer. The line moves linearly from `path` to `path_end` over the layer, for drone or zoom shots. Use the same point count so the nodes follow the move. |
| `mode` | `pass` | `draw`: the head shoots out of the start and settles onto the end over `draw_s` (ease-out cubic), the line stays, and everything fades over the last `fade_s`. `pass`: a segment `length` long runs through and out over the whole layer, bright at the head and fading to nothing at the tail (for carrying the eye across a cut). `hold`: the whole line is there, fading in and out over `fade_s`, while the head scans along it at ~1300 px/s, again and again. |
| `draw_s` | 1.8 | `draw` only: seconds the head takes to reach the end. |
| `length` | 0.6 | `pass` only: segment length as a fraction of the path. |
| `fade_s` | 0.4 | `draw`: fade-out; `hold`: fade-in and fade-out. 0 = hard cut. |
| `style` | `smooth` | `smooth`: centripetal Catmull-Rom through the points. `circuit`: between each pair of points a horizontal (or vertical) half-run, one 45° run, then the other half-run, with 12 px rounded corners (plus the lane spread, so inner lanes keep a radius), like a PCB trace. Edge extensions run straight out of the edge. |
| `lanes` | 1 | 1–3 parallel lines. |
| `lane_gap_px` | 14 | Distance between lanes at 1080p. |
| `ticks` | 0 | Measurement ticks along the line; 0 = off. 12–24 suits a full-width line. |
| `beats` | `""` | Beat times in layer seconds, e.g. `"0.6, 1.8, 3.0"`. |
| `core_px` | 1.6 | Core width at 1080p (1–4). Glow widths are measured from it. |
| `glow` | 1 | Glow and bloom strength (0–2). 0 leaves the core and keyline only. |
| `color` | `#6696E6` | Glow hue. The core is this colour lifted toward white. |
| `seed` | 11 | Lane jitter and the `hold` scan phase. |

## Choosing a path

Pull a gridded frame from the shot and ride its own
line (river channel, Earth's limb, a curtain's lower edge, a lava flow) with
4–8 points, start or end on an edge when the line leaves the frame. Points
a line should mark go where you want diamonds: every path point inside the
frame becomes a node. `circuit` suits city grids, roads, terraces, anything
built. It looks wrong on organic lines, so keep `smooth` there. Lanes are
offset sideways: on a tight curve (radius under the lane spread) the inner
lane folds, so smooth out tight bends when using 3 lanes.

## Tested prop sets (previews in review/trace)

All rendered on a Windows desktop at 1920×1080 (d3d11), 720p copies alongside.

(a) **Draw along the braided river** (`srcpack/braided.mp4` from 0 s,
`trace-braided-draw-720p.mp4`):

```json
{"mode":"draw","duration_s":4,"draw_s":1.8,"ticks":16,"beats":"2.4,3.0",
 "path":"0,0.45;0.2,0.42;0.4,0.37;0.6,0.45;0.8,0.50;1,0.45"}
```

(b) **Circuit pass over a bright waterfall** (`srcpack/falls.mp4` from 0 s,
`trace-falls-circuit-720p.mp4`):

```json
{"mode":"pass","style":"circuit","duration_s":2.4,"length":0.7,"lanes":2,"ticks":12,"beats":"1.2",
 "path":"1,0.22;0.72,0.40;0.45,0.62;0.2,0.70;0,0.80"}
```

(c) **Three tracks passing over black** (`trace-3lane-black-720p.mp4`):

```json
{"mode":"pass","lanes":3,"lane_gap_px":14,"duration_s":4,"length":0.8,"ticks":20,"beats":"1.2,2.4,3.6",
 "path":"0,0.70;0.30,0.52;0.62,0.58;1,0.36"}
```

(d) **Hold on Earth's limb** (`srcpack/iss.mp4` from 0 s, dark NASA footage,
`trace-iss-hold-720p.mp4`):

```json
{"mode":"hold","lanes":2,"lane_gap_px":10,"duration_s":3,"fade_s":0.3,"ticks":24,"beats":"0.6,1.2,1.8,2.4",
 "path":"0,0.6;0.18,0.555;0.5,0.53;0.8,0.535;1,0.55"}
```

For a transition across a cut: `pass`, a diagonal from one edge to the
opposite edge, `length` 0.8, `duration_s` 1.2–1.6, centred on the cut, with
the cut's time in `beats` so the line kicks as the picture changes.

## Notes

- Brightness varies along the line (comet, pass tail), so each lane is
  stroked as runs of at most 160 px, or a brightness change of 0.2. Each run
  carries a linear gradient between its end brightnesses and joins the next
  with a butt cap. The stroke count, not the pixel area, is what a frame
  costs, so runs are kept long.
- The head's spark and dark disc are radial-gradient fills, not blits of a
  small sprite canvas: such a canvas stays on the CPU, and every blit into
  the GPU canvas re-uploads it (that was ~15 ms of a frame).
- The outer keyline and the bloom are drawn once around a lane bundle (by
  the innermost lane, widened by the spread), not per lane.

## Cost

Measured on a Windows desktop (Chromium, d3d11, 1920×1080). Each sample is
`frame(t)` plus a 1-px `getImageData`, which forces the canvas to raster.
The median is over every frame of the preview prop sets above:

| Set | median | p90 |
| --- | --- | --- |
| (a) draw, 1 lane, 16 ticks | 7.7 ms | 9.4 ms |
| (b) circuit pass, 2 lanes | 4.4 ms | 14.1 ms |
| (c) pass, 3 lanes, 20 ticks | 9.1 ms | 18.9 ms |
| hold, 3 lanes, 24 ticks (worst case) | 15.1 ms | 19.3 ms |

JavaScript alone is 1–2 ms a frame. The first frame after setup takes about
0.1 s while Chromium compiles its shaders.

