# Packaging the "Threads" kit for a reproducible agent run

Goal: a user who runs the published prompt with Claude Opus 5.5 inside WeftCut gets a
film comparable to the homepage one. The kit should narrow the agent's choices — what
the material is, where the music's joints are — without doing the edit for it.

## What makes a run diverge today

1. **Finding the good seconds.** The sources are 15 s to 36 min long, and the good
   seconds are few (the loom close-up is 10 s inside a 36-minute documentary with burned
   subtitles). An agent that cannot watch footage at full rate will pick differently on
   every run.
2. **Hearing the music.** The agent cannot listen. Without bar lines it cuts on guessed
   times, and a music edit off by one sixteenth sounds broken. WeftCut's MCP surface has
   `detect_silences` but no beat or bar detection.
3. **Framing.** Burned-in subtitles, timestamps, year labels and tents sit in the frame;
   without a safe area the agent will show them.
4. **Spec mismatch.** Mixed frame rates (24/25/30/50), 720p to 4K, VP9/H.264, odd aspect
   ratios (the aurora is 3:2) — each a chance for a conform error.

## Proposed kit layout

```
footage/
  01-cosmos-vela-filaments.mp4      8 s   ESO, CC BY 4.0          carrying
  02-planet-limb-aurora.mp4         8 s   NASA SVS, PD             carrying
  03-planet-aurora-from-ground.mp4  6 s   Commons, CC BY 4.0       interchangeable
  04-nature-braided-river.mp4      10 s   NASA SVS/Landsat, PD     carrying
  05-nature-lava-river.mp4          8 s   Commons, CC BY 3.0       carrying
  06-nature-lava-veins.mp4          6 s   Commons, CC BY 3.0       interchangeable
  07-nature-waterfall-strands.mp4   6 s   Commons, CC BY 3.0       interchangeable
  08-nature-waterfall-threads.mp4   6 s   Commons, CC BY 3.0       interchangeable
  09-nature-cicada-wings.mp4        6 s   Commons, CC BY 4.0       interchangeable
  10-human-loom-warp.mp4            6 s   Commons, CC BY 4.0       carrying
  11-human-loom-shuttle.mp4        10 s   Commons, CC BY 4.0       carrying
  footage.json                      per clip: role, act, licence, credit line,
                                    best_in/best_out, safe_area (normalised rect), motion
music/
  bach-prelude-c-major-bwv846.ogg   the full recording, untouched
  bars.json                         bar lines, half bars, harmony per bar, final chord,
                                    and 2–3 recommended join pairs with the reason
CREDITS.md                          the attribution lines from SHOTLIST.md
```

- **One spec for every clip**: 1920×1080, 30 fps CFR, H.264 High, yuv420p, BT.709,
  CRF 21 (preset slow), no audio track (none of these shots needs sound; the music carries the film).
  Same idea as the current Aurora Ridge kit's "identical stream spec".
- **Pre-trimmed to the best 6–12 s**, with 1–2 s of handle either side of the moment
  that matters, so the agent still chooses in/out points (a real editing decision) but
  cannot land on the wrong shot. Where the moment is short (the shuttle pass, the wings
  unfolding), `footage.json` names it (`best_in`/`best_out`).
- **Pre-conformed, not pre-graded**: crop away burned subtitles/labels and conform the
  aspect (the Kente clips become clean 16:9 crops), but leave colour alone. The cohesive
  grade is something WeftCut should be seen doing (effects/LUT on the timeline).
- **File names describe content and act** (`04-nature-braided-river.mp4`): Opus reads
  names first; the number gives the descent order without dictating the cut.
- **No pre-made 9:16 sources**: reframing is a capability to show; `safe_area` in
  `footage.json` tells the agent where the subject is, so its crops are comparable.

## Music: ship the full prelude plus `bars.json`

Ship the full, untouched prelude **and** `music/bars.json`. Not the prelude alone:

- The full recording keeps the musical edit an agent decision (which bars, where to
  join) — that is the showcase.
- `bars.json` replaces the hearing the agent does not have. With it, a run that picks
  bars 1–3 + 20–24 + 35 will produce the same joins every time; without it, joins land on
  estimated times and some runs will sound wrong — exactly the gap between a homepage
  demo and a user's run that the maintainer wants to avoid.
- Keep it descriptive: bar times, harmony labels and why each recommended join works,
  not an EDL. (`music/bars-bwv846.json` in this folder is a draft of the format.)
- Do not ship a pre-cut 42 s music edit: it would remove the hardest and most impressive
  decision, and its fixed length would force the picture edit.

## Prompt shape (sketch)

Tell the agent: the concept (scale descent, warp/weft), the four acts in order, target
length 40–45 s, that cuts must land on bar lines from `bars.json`, the cutting rhythm
(long shots then halving towards the climax), the end-card text, and the grade intent.
Do not give it the shot timings. Then a checklist like the current README's (cuts on
bar lines ±1 frame, final chord under the end card, total 40–45 s, no subtitles or
labels visible, every shot from the kit, credits present).

## Size estimate

Measured by encoding three of the heaviest clips (fine detail and white water are what
H.264 spends bits on); the full set is extrapolated by clip length.

| Test clip (1080p30, no audio) | CRF 18, preset medium | CRF 21, preset slow |
|---|---|---|
| lava field + river, 10 s | 10.6 MB (1.06 MB/s) | 7.0 MB (0.70 MB/s) |
| braided river time-lapse, 10 s | 9.6 MB (0.96 MB/s) | — |
| waterfall, 8 s (worst case: white water) | 15.6 MB (1.95 MB/s) | 11.0 MB (1.37 MB/s) |

The proposed layout is ~80 s of footage. **Estimate: 65–75 MB at CRF 21, 95–110 MB at
CRF 18**, plus 3.6 MB for the Vorbis prelude (41 MB if shipped as FLAC) and a few KB of
JSON. The current Aurora Ridge kit is about 8 MB, so this is roughly 9× larger: still
fine as plain git files (no file near GitHub's 100 MB limit, each clip 4–12 MB), but
consider shipping the footage as a release asset so a shallow clone of the prompt and
checklist stays light. Recommendation: CRF 21, preset slow (not yet compared side by side with CRF 18 at the
sizes the homepage shows); the water and lava clips are the only ones near or above 1 MB/s.

## Before this can ship

- The kit repo's README and LICENSE say *everything is MIT*: add `CREDITS.md` and a
  LICENSE section stating that footage and music keep their own licences (CC BY 3.0/4.0,
  public domain, CC0).
- Replace the loom close-up with a clean one if at all possible (see SHOTLIST.md,
  "Footage still missing"); it is the image the film ends on.
- NASA and ESO non-endorsement wording stays in CREDITS.md.
- Someone listens to the two musical joins.
