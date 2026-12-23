# Weft Motifs: visual spec

Enough to rebuild equivalent Motifs without the source. World units are three.js units; times are seconds of the Motif's own time at 30 fps.

## weft-cosmos (1920×1080, opaque, 10 s, `max_duration_prop: duration_s`)

1. **Idea.** Warp (pale silver, set first: the human's intent) and weft (gold, shuttling across: the agent) weave a cloth; the cloth spins, winds into spiral arms and unravels into a galaxy in which both colours mix. Ground `#020204`.
2. **Warp, 0.25–1.9 s.** 7 vertical threads, 1.35 apart, colour `warp` `#E8E2D4` at ~half brightness, drawn top to bottom one after another (0.12 s apart, 1.5 s each, ease-out), each with a small glowing tip.
3. **Weft, 1.25–3.9 s.** 5 horizontal threads, 1.2 apart, colour `weft` `#F2B45A`, shuttling alternately left→right and right→left (0.3 s apart, 1.4 s each) with a bright head. Real interlace: weft is over warp where column+row is even, under otherwise; threads bob ±0.16 in depth and the thread underneath goes dark within ±0.24 of each crossing. Hold the finished weave for a beat.
4. **Threads** are camera-facing ribbons ~0.15 wide with a bright core and soft halo, additive. The cloth hangs slightly turned in space (≈ −0.3, 0.12, −0.05 rad) so the push-in reads as depth.
5. **Galaxy turn, from `cue_galaxy_s` (3.9 s).** Over ~2.8 s (smootherstep) the cloth plane rotates into the galaxy disk (tilted ~58° back, rolled ~24° for a diagonal) and shrinks 30 %; every point swirls by `spin / (0.35 + 0.65·r)` with `spin` easing to 4.2 rad over 3.4 s, so inner radii turn faster and the straight threads wind into trailing spirals. The threads fade as they wind.
6. **Fibres.** 14,000 × `density` particles, each born at a random point on a thread (taking that thread's colour), released over 1.1 s after the cue, travelling 1.5–2.3 s along a polar blend (radius and an angle unwrapped to always turn forward) onto its galaxy orbit.
7. **Galaxy.** 22 % bulge (radius < ~1, `core` `#FFD49A`), 63 % on 2 trailing log-spiral arms (angle = arm·π − 1.45·ln(r/0.5) + scatter, r = 0.5 + exponential(1.55) up to 6.4), 15 % between arms. Orbit speed 0.62 / (0.55 + r)^0.85 rad/s. Colour: radius blend `core` → `arms` `#7D93FF`, then 50 % toward the fibre's thread colour.
8. **Thread-like trails.** Each fibre is a 1-px additive line through 14 samples of its own path over the previous 1.0 s, fading to the tail. Keep each fibre's light constant (dim fast, long streaks) or the swirl burns to white; scale line brightness with frame height so every capture size has the same exposure.
9. **Atmosphere.** 2,200 faint additive nebula puffs along the arms (`dust` `#B07CFF` / `arms`), 900 dark dust puffs just inside the arms (normal blend, 40 %), a soft gold glow sprite at the core, 1,800 tiny background stars fading up from 3 s to 8 s.
10. **Camera.** fov 35°, one continuous move: z 17 → 11.8 (smootherstep over the shot), a small sideways and upward drift, aim drifting 0.45 down so the galaxy sits above the title.
11. **Finish.** Half-float render target, UnrealBloom (strength 0.6, radius 0.55, threshold 0.12), ACES tone mapping at exposure 0.95, CSS vignette, 5 % film grain shifted every frame.
12. **Title, from `cue_title_s` (6.4 s).** `title` in Cormorant Garamond Light 74 px, tracking 0.5 em, bottom-centred 92 px up over a faint dark gradient; it fades in over 1.8 s from blur 8 px with tracking closing from 0.75 em. `tagline` in the italic, 30 px, 80 % opacity, 0.6 s later.
13. **Props:** `duration_s`, `title`, `tagline`, `warp`, `weft`, `core`, `arms`, `dust`, `seed` (all randomness via `ctx.random`), `density`, `cue_galaxy_s`, `cue_title_s`, `exit` (`fade` fades the whole Motif out over the last 0.8 s).

## weft-transition (1920×1080, transparent, 1.2 s, `max_duration_prop: duration_s`)

1. Canvas 2D, centred on a cut on the track above it. Each 12 px row (`thread_px`) of woven cloth runs on its own clock: its head sweeps across in 28 % of the layer, rows lagging 0–0.22 (top rows first, plus jitter) so the edge is a ragged diagonal; its tail follows 50 % later. Every row covers the frame at the midpoint, where the cut sits.
2. The cloth is a repeating plain-weave tile: dark `ground` `#08070B`, dim fine gold weft rows, silver warp every 5 rows, over/under alternating; light rides the edges: a bright gold run behind each glowing shuttle head, a silver glow and a loose fraying thread at the tail, and a faint diagonal sheen across the sheet. The middle of the sheet stays dark.
3. Props: `duration_s`, `direction` (left_to_right, right_to_left), `weft`, `warp`, `ground`, `thread_px`, `seed`.
