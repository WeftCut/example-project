# Weft HUD

Transparent 1920×1080 overlays that make the film legible: who is speaking
and what the agent is doing. Two voices, never mixed:

- **Person** = warm off-white (`warm`, default `#EDE6DA`): Source Serif 4
  Regular (prompts, tack replies, titles), typed by hand with a caret. Label in
  Inter Medium caps ("YOU").
- **Agent** = brand blue (`color`, default `#6696E6`): IBM Plex Mono, hairline
  lines with a soft glow and a thin dark edge, nodes, keyframe diamonds,
  measured ticks. Label in mono caps ("AGENT").

Canvas 2D, no WebGL. `setup` lays out every line and the time each character
appears (seeded by `seed` through `ctx.random`); `frame(t)` only reads that
table, so each frame is a pure function of t. Everything enters with its own
animation (type-on, line draw, fade + rise); the last `fade_s` seconds fade the
whole layer out. Put it on a track above the footage.

## Props

Common to every kind:

| Prop | Type | Default | Meaning |
| --- | --- | --- | --- |
| `kind` | enum | `prompt` | `prompt`, `callout`, `tack`, `strip`, `title` |
| `duration_s` | number | 6 | layer length (1–60) |
| `seed` | number | 1 | typing rhythm, strip tints/overlays |
| `color` | color | `#6696E6` | agent voice |
| `warm` | color | `#EDE6DA` | person voice |
| `scale` | number | 1 | size multiplier (0.4–3); 1 = sizes below at 1080p |
| `fade_s` | number | 0.4 | fade-out at the end (0 = none) |
| `scrim` | number | 0.35 | strength of the soft dark pool / bubble backing behind text (0 = none) |
| `cps` | number | 22 | person typing speed, characters per second (before seeded jitter and punctuation pauses) |

Per kind (props a kind does not list are ignored by it):

### `prompt` — the person types intent

| Prop | Use |
| --- | --- |
| `text` | the prompt; line breaks with a newline, a literal `\n`, or `\|`; long lines wrap |
| `anchor` | `bottom-left` (last line ends at y 0.775, x 150 px), `top-left` (starts below y 0.2), `center` |
| `label` | tiny caps label above the text, after a short warm hairline (default `YOU`; empty hides it) |

Source Serif 4 Regular 52 px, label 19 px; caret solid while typing, soft 1.05 s blink after. Typing starts
at 0.55 s. Irregular rhythm: per-character gaps 0.45–1.55× of 1/`cps`, +0.26–0.38 s
after `.!?`, +0.12–0.2 s after `,;:—`, an occasional hesitation at a space.

### `callout` — the agent notices something in the shot

| Prop | Use |
| --- | --- |
| `at` | `"x,y"` in 0..1, the point |
| `track_to` | optional `"x,y"`: the point moves linearly from `at` to here over the layer (label stays put; the leader stretches) |
| `side` | `auto`, `up-right`, `up-left`, `down-right`, `down-left` — where the label goes (auto: right of points left of x 0.6, above points below y 0.38) |
| `text` | label, set in mono caps (e.g. `ISS · limb · 00:04–00:07`) |
| `sub` | optional second line, mono, as typed (e.g. `slow drift · aurora 557 nm`) |

0–0.4 s node (ring settles, four ticks reach out, inner dot; then a slow pulse
every 1.8 s); 0.22–0.82 s the leader draws (45° to an elbow diamond, then a
measured run under the label); label types from 0.8 s at ~42 cps, sub after it.

### `tack` — a tack exchange

| Prop | Use |
| --- | --- |
| `at` | `"x,y"` top-left of the agent bubble |
| `text` | the agent's question (mono 28 px, blue, `agent_label` 17 px above; the reply label is 15 px) |
| `agent_label` | default `AGENT` |
| `reply`, `reply_at` | the person's answer (warm upright serif 36 px, `label` above), its bubble starts at `reply_at` s and types by hand with a caret |
| `label` | default `YOU` |
| `resolve`, `resolve_at` | agent's resolve line under the reply at `resolve_at` s; a leading `✓` is drawn as a vector check (the bundled faces have no ✓) |

Bubbles: 6 px rounded, hairline outline that draws itself round the perimeter,
dark translucent backing (`scrim`). A hairline thread joins the question to the
reply. No reply → only the question; no resolve → no third line.

### `strip` — the agent building the film on a timeline

| Prop | Use |
| --- | --- |
| `cuts` | seconds, comma-separated: the time each V1 clip lands (also its start on the strip; the strip spans `duration_s`) |
| `names` | clip names, `;`-separated, in cut order |
| `sub` | header text (default `<agent_label> · assembling`); a live clip count and a mm:ss:ff timecode sit on the same row |

Rows end at y 0.86 and grow upward with `scale` (y 0.78–0.86 at scale 1), x 196 px → W−150 px; header 15 px, clip names 16 px: ruler with quarter-second ticks, V2
(violet `#9B8FE8` overlay blocks on about half the clips, placed partway in),
V1 (clip blocks in blue/slate tints with names), A1 (a waveform with an attack
every 0.15 s, the BWV 847 sixteenth; laid whole in the first 0.7 s, brighter
behind the playhead). On each cut: the block wipes in, a blue tick flashes,
a diamond stays on the ruler. Playhead runs t/`duration_s` across.

### `title` — a statement

| Prop | Use |
| --- | --- |
| `text` | the statement (Source Serif 4 Regular, warm); `\|` or newline breaks lines |
| `sub` | optional mono caps line (light blue, 24 px ≈ 0.022 H, tracking 0.18 em) under a short blue hairline |
| `anchor` | `center` (108 px) or `lower-third` (76 px, left at 150 px, last line at y 0.745; `bottom-left` means the same) |

Per word: fade + 0.26 em rise + blur 10 px → 0 over 0.9 s, words 0.12 s apart.
The hairline grows 0.3 s after the last word starts; the sub types on after it.

## Preview props

`review/hud2/` (2026-12-24, Source Serif 4, `cps` 22 by default) re-renders
`title`, `prompt`, `tack`, `strip` and `title-lower` with the same props as
below; `review/hud/` holds the first round (Cormorant Garamond, `cps` 17).

Rendered on a Windows desktop with the harness (`HARNESS_ANGLE=d3d11`) and
`--backdrop cut:<clip>:<clip>` (the same clip both sides), 30 fps, 1080p plus a
720p copy. Contact sheets are 3 frames per row at the listed times.

| Preview | Backdrop | Props | Sheet times (s) |
| --- | --- | --- | --- |
| `prompt` | spruce | `{"kind":"prompt","duration_s":7,"text":"Open on the stars. Bach, C minor.\|End on a loom — and on us.","anchor":"bottom-left","seed":3}` | 0.3, 0.9, 1.8, 2.8, 4.0, 6.0 |
| `callout` | iss | `{"kind":"callout","duration_s":5,"text":"ISS · limb · 00:04–00:07","sub":"slow drift · aurora 557 nm","at":"0.56,0.47","track_to":"0.54,0.465","side":"down-right","seed":2}` | 0.15, 0.35, 0.6, 1.0, 1.6, 3.5 |
| `tack` | falls | `{"kind":"tack","duration_s":6,"text":"Hold the falls a beat longer?","reply":"Yes — and warmer.","resolve":"✓ applied","reply_at":1.7,"resolve_at":3.6,"at":"0.56,0.22","seed":4}` | 0.25, 0.9, 2.0, 3.0, 3.8, 5.0 |
| `strip` | spruce | `{"kind":"strip","duration_s":7,"cuts":"0,0.9,1.8,2.7,3.6,4.5,5.4,6.3","names":"stars;limb;aurora;river;falls;spruce;lava;loom","sub":"agent · assembling","seed":5}` | 0.3, 0.95, 2.0, 3.65, 5.0, 6.6 |
| `title` | falls | `{"kind":"title","duration_s":4.5,"text":"You bring the intent.","sub":"the agent does the weaving","anchor":"center","seed":6}` | 0.2, 0.45, 0.8, 1.3, 2.2, 3.5 |
| `prompt-center` | falls | `{"kind":"prompt","duration_s":4,"text":"Hold the falls a beat longer — and warmer.","anchor":"center","seed":8}` | 0.5, 1.5, 3.5 |
| `title-lower` | iss | `{"kind":"title","duration_s":4,"text":"The agent does the weaving.","sub":"every cut · caption · transition","anchor":"lower-third","seed":9}` | 0.4, 1.2, 3.0 |

Example render (PowerShell on Windows, from the harness folder; quote the JSON
for your shell, or pass it from a file through a small node wrapper):

```
node render.mjs ..\weft-hud --props '<json>' --mp4 C:\Users\u\out\hud-tack.mp4 --scale 1280x720 --backdrop "cut:..\..\..\..\srcpack\falls.mp4:..\..\..\..\srcpack\falls.mp4"
```

## Fonts

All OFL, licence files in `assets/`: Source Serif 4 Regular
(`@fontsource/source-serif-4`; close to the site's Georgia), IBM Plex Mono Light/Regular (`@fontsource/ibm-plex-mono`), Inter Medium
(`@fontsource/inter`). Latin subsets: characters outside Latin-1 plus general
punctuation (·, —, – are in; ✓, → are not) fall back to a system face — except
the resolve line's leading ✓, which is drawn.
