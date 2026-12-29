# Weft Loom

The closing shot of "Threads", drawn in lines. 1920×1080, opaque, 7.2 s by
default (`max_duration_prop: duration_s`). Canvas 2D, no libraries.

Fine warm warp threads (`#E8E2D4`, the person) hang in a near-black void. There
is no loom furniture: the loom is implied by the threads alone. Crisp blue weft
lines (`#6696E6`, the agent) shoot across them on the beats of the music, with a
bright core, a tight glow and a scanning head. They pass over and under the warp
in plain weave. Each beat weaves one lane of rows, several lines at once (the
agent working in parallel). Each beat also kicks the band's brightness a little.
Once the last lane is in, the
lanes part, a ruler and track labels (`V3 V2 V1 A1`) fade in, and a playhead
sweeps across. Behind the playhead the band becomes clips on timeline tracks:
rounded boxes in slightly different blue and slate tints. Inside a clip the
weave closes up into plain track lines, and the cuts between clips go dark.

## Timeline (as cut in v3: `duration_s` 9.7, `beats` "0.77, 1.59, 2.97, 3.73", `arrive_from` left)

| time | what happens |
|---|---|
| 0.0 | Warp already in place; the camera is at 1.35× and starts a slow pull-back. The arriving line is already moving in from the left edge. |
| 0.0–0.77 | The arriving line runs straight into row 1 and across the cloth. It lands on the far selvedge exactly on beat 1. |
| **0.77, 1.59, 2.97, 3.73** | Each beat weaves one lane: A1, V1, V2, V3. Each lane is woven in waves of 3 lines (`concurrency`), launched 0.08 s apart in alternating directions. Wave 1 lays rows 1, 3 and 5 of the lane and wave 2 (0.17 s later) fills rows 2, 4 and 6. Each line takes 0.28 s to cross. Each beat pulses the warp and kicks the weft brightness. |
| ~4.34 (45 %) | The last row lands. Over 0.5 s the lanes part. The ruler and labels fade in. The warp above the band dims, and below the band it almost fades out (the edit's end title sits in the lower third). |
| 4.94–8.44 | The playhead sweeps left to right with a running timecode, and clips resolve behind it. The sweep ends about 1 s before the end. |
| end | The finished timeline holds. On screen it sits between y ≈ 0.29 and 0.67 of the frame, with the ruler and timecode at about 0.29. |
| dur − 2 s → end | Optional `title`, then `tagline` (Cormorant Garamond, warm off-white `#EDE6DA`). |

With the manifest defaults (7.2 s, beats "0.6, 1.8, 3.0, 4.2") the last beat comes after 45 %, so the weave is squeezed to its 60 % limit. Weaving ends at about 4.6 s, and the sweep runs from about 5.2 to 6.2 s.

## Props

| prop | default | meaning |
|---|---|---|
| `duration_s` | 7.2 | Shot length (5–20). The pull-back runs until 0.8 s before the end. |
| `beats` | `"0.6, 1.8, 3.0, 4.2"` | One lane per beat, at most 5. Each beat is a time in seconds, separated by commas or spaces, with 0.3 ≤ beat ≤ duration − 0.8. On its beat, a lane's first row launches. With an arriving line, beat 1 is when that line lands instead, and lane 1's other rows launch from that beat on. |
| `rows` | 6 | Rows per lane (2–10). |
| `concurrency` | 3 | Lines launched together per wave (1–6). A lane is woven in ⌈rows / concurrency⌉ waves, 0.17 s apart, each laying rows spread across the lane. 1 gives one line at a time. |
| `pick_s` | 0.08 | Stagger between the concurrent lines of a wave. |
| `arrive_from` | `left` | Where the previous shot's line enters. `left` and `right` enter level with row 1 and run straight in. `top`, `bottom`, the four corners and a point `"x,y"` (0..1, y down) take a 45° or vertical route, like a circuit trace, with a node diamond at each turn. If that route meets row 1 inside the cloth, the row splits at a node and spreads both ways. An edge entry is already in motion at t = 0; an inside point grows from there. `none` gives no arriving line. |
| `timeline_nod` | `on` | `off` leaves plain woven cloth: no lanes parting, clips, ruler, labels or playhead. |
| `title`, `tagline` | `""` | Optional end text that fades in from duration − 2 s. |
| `warp`, `weft`, `slate` | `#E8E2D4`, `#6696E6`, `#5B7196` | Thread colours. Video clips use tints of `weft`, with a touch of the code violet `#9B8FE8` on some; A1 uses tints of `slate`. |
| `seed` | 7 | Warp jitter, waviness, brightness and the clip layout. |
| `exit` | `none` | `fade` fades the whole layer out over the last 0.8 s. |

## Cutting `beats` to the music

1. Take the bar or half-bar downbeats from the Bach track and subtract the
   layer's start time from each.
2. The first beat should leave the arriving line about 0.4 s or more: it runs
   from the frame edge across the whole cloth by then, and a later beat makes it
   slower.
3. A lane is busy for (waves − 1) × 0.17 + (concurrency − 1) × `pick_s` +
   0.28 s after its beat; at the defaults that is 0.61 s. If that would run the
   last lane past 45 % of the shot, all three timings shrink to fit, but never
   below 60 %. Beats closer than that overlap lanes, which works, but more heads
   are in flight at once.
4. The timeline phase gets everything after the weaving. The sweep starts 0.6 s
   after the last row lands and ends 1 s before the end, lasting 0.8–3.5 s.
   Keep the last beat at or before about 0.45 × duration − 0.6 s.

## How it is built

- **Layout** is in design units: 1080p pixels at camera scale 1. There are 83
  warp threads 16 apart, centred, with a selvedge at x ≈ 304 and one at 1616. Rows
  are 12 apart and stack upwards from the bottom of the band, like video tracks
  above V1; lanes part by 24 at the end. The final band is centred at y = 470.
- **Camera.** The only move is a 2D scale from 1.35 to 1, plus a focus that
  drifts from lane 1 up to the band's centre. There is no perspective.
- **Over/under is cut into the strokes.** Row r passes over warp i when i + r
  is even. Where a row passes over a warp, the warp stroke has a 3.2-unit gap;
  where it passes under, the row stroke does. There is no textured surface,
  so the cloth cannot alias. Every thread is one antialiased stroke, at least
  about 1 px at 720p, and the spacing stays at 10 px or more in a 720p copy.
- **Warp** threads sit slightly off their slots. They wave gently, with a phase
  that drifts over time, each at its own brightness. A vertical gradient fades
  them in at the top and bottom.
- **Weft:** a glow pass (two wide strokes, additive), the cut core strokes
  (additive), and a hot gradient trailing about 260 units behind each head.
  On each beat, every laid row's heat is raised by 0.5 × exp(−Δt / 0.3 s),
  which brightens and whitens the band.
  Heads are a radial glow, a tick across the line and a white core. A small
  diamond sparks where each row launches and lands.
- **Clips** are seeded per lane. In the area the playhead has passed, a rounded
  box fills over the warp (dark first, then the tint). The rows inside it close
  their under-gaps and take the clip's tint. Rows in the cuts between clips go
  down to 12 %.
- **Fonts:** Cormorant Garamond Light and Light Italic for the end text;
  JetBrains Mono Regular for the labels and timecode. Both are OFL and bundled
  with their licences (`assets/OFL.txt`, `assets/OFL-JetBrainsMono.txt`).
- **Determinism.** Every state is computed from t in `frame(t)`, and all
  randomness goes through `ctx.random('weft-loom:<seed>:…')`.

## Cost

Measured on a Windows desktop (Chromium, ANGLE d3d11):
- Setup takes 17–70 ms.
- `frame()` takes 1–5 ms after the first frame (about 110 ms cold).
- The harness spends 0.31–0.54 s per 1080p frame, almost all of it on the PNG
  screenshot.
- The v3 cut (9.7 s, 291 frames) plus its 720p copy took 127 s.
- This is far inside the app's 5 s deadline. It is Canvas 2D with no WebGL, so
  there is no GPU-only path. Not measured on a machine without a GPU.

## Known limits

- The camera move is deliberately flat: a 2D scale with no depth.
- The weaving phase is the same gesture repeated per lane: waves of parallel
  lines plus the beat kick.
- In the v3 timing the sweep is long (3.5 s, its maximum) and the timeline then
  holds still for about 1.3 s.
- At 720p a few warp threads look slightly brighter or dimmer than their
  neighbours as they cross pixel boundaries. This is mild and there is no
  moiré pattern.
- The clip layout is seeded, not taken from the film's real edit; the labels
  are always A1 at the bottom and V1… above it.
- These previews come from the harness, not the desktop app's capture host.
