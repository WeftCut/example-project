# Lab: "Threads" animatic

A rough ffmpeg-only animatic for a new example film: a scale descent from the cosmos to
a planet to rivers, lava and water, down to a weaver's hands at a loom, cut to Bach.
It tests whether this footage, music and structure produce awe before an agent cuts the
real film inside WeftCut. Not the kit, not the final film.

| File | What |
|---|---|
| `media/threads-c-major-16x9-720.mp4` | main cut, BWV 846, 2.39 matte, 44.9 s |
| `media/threads-c-major-9x16-720.mp4` | same cut reframed for vertical, 44.9 s |
| `media/threads-c-minor-16x9-720.mp4` | alternative music, BWV 847, 50.1 s |
| [`SHOTLIST.md`](SHOTLIST.md) | every shot: source, licence proof, in/out, role, attribution, weak spots, missing footage |
| [`MUSIC.md`](MUSIC.md) | recordings, licence proof, how bar lines were found, edit points in bars and seconds |
| [`KIT.md`](KIT.md) | proposed packaging for a reproducible agent run, with size estimate |
| `music/bars-*.json` | bar-line grids (draft of the kit's `bars.json`) |
| `build/` | fetch, analysis and render scripts |

Rebuild (needs ffmpeg ≥ 6 and Python 3, nothing else):

```sh
build/fetch-sources.sh            # ~380 MB into src/ and music/, Wikimedia-friendly pacing
# put a thin serif at fonts/cg-300.ttf (Cormorant Garamond Light, SIL OFL)
python3 build/animatic.py c-major 16x9          # 720p delivery; add --res master for 1080p
build/render-all.sh                              # the other versions
```

Media © their authors under CC BY 3.0/4.0, public domain or CC0 — see SHOTLIST.md for
the attribution lines. They are not covered by this repository's MIT licence.
