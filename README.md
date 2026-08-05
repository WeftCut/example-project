# WeftCut example project — "Aurora Ridge"

A reproducible MCP editing fixture: four synthetic source clips, the verbatim brief
that drove the agent session on [weftcut.com](https://weftcut.com), and an assertion
table for checking the resulting project state against the claim.

<p align="center">
  <img src="footage/preview.webp" width="860" alt="2x2 contact sheet of the four source clips: aurora, ridgeline, lakeside, embers">
  <br>
  <sub>The first 8 s of each source clip, 2&times;2, 12 fps, silent
  (<code>footage/preview.webp</code>, derived). Masters in <a href="footage/"><code>footage/</code></a>.</sub>
</p>

<p align="center"><strong><a href="README.zh-CN.md">简体中文文档 →</a></strong></p>

**Claim under test.** A headless agent, driving [WeftCut](https://github.com/UncleChair/WeftCut)
exclusively through its MCP tool surface, assembles a 15 s / 1920&times;1080 / 30 fps
sequence in a single pass with no human input on the timeline: a three-act A roll,
two transitions, keyframed opacity and scale param tracks, a blur effect, a motif
with typed props, three subtitle layers, a silence-driven trim, a marker and a
checkpoint. This repository is the fixture set for reproducing that run locally and
verifying the output against the project document.

## Contents

| Path | Description |
| --- | --- |
| `footage/*.mp4` | 4 source clips — identical stream spec, one planted feature each |
| `footage/preview.webp` | derived contact sheet (960&times;540, 12 fps, animated) — documentation only |
| `prompts/aurora-ridge.md` | the brief, verbatim from the recorded session; `<REPO>` is the only placeholder |
| `prompts/aurora-ridge.zh-CN.md` | the same brief, Simplified Chinese |
| `weftcut-mcp.example.json` | MCP client config template (streamable HTTP + bearer) |
| `tools/scenes.html` | the deterministic renderer the clips were rasterized from |

## Source media

Every clip: `mov,mp4` container, `h264` High@4.0 `yuvj420p` 1920&times;1080 @ 30/1 fps,
300 frames, 10.000 s, `aac` LC 48 kHz stereo ~161 kb/s. Video bitrates 0.68–2.09 Mb/s.
The scenes are synthetic; each carries a feature the brief forces the agent to handle.

| Clip | Scene | Planted feature | Exercises |
| --- | --- | --- | --- |
| [`aurora.mp4`](footage/aurora.mp4) | Aurora curtains over a ridge, seeded starfield, ambient pad | Meteor streak, source-relative **6.20 s – 7.00 s** | deliberate in/out point selection |
| [`ridgeline.mp4`](footage/ridgeline.mp4) | Sunrise behind layered ridges, mist, birds, swelling pad | Continuous slow motion, no cut points | `scale_x`/`scale_y` param tracks (push-in) |
| [`lakeside.mp4`](footage/lakeside.mp4) | Dusk mirror-lake, moon, shimmer path, reeds, calm pad | Static frame, hard to hide a bad cut in | wipe transition as the incoming layer |
| [`embers.mp4`](footage/embers.mp4) | Bokeh embers over an off-frame fire, crackle bed | Audio floor below −45 dBFS from **4.010667 s to 7.210729 s** (3.200063 s) | `detect_silences` → trim/split |

Both planted features are verifiable before you start:

```sh
ffprobe -v error -select_streams v:0 \
  -show_entries stream=codec_name,profile,pix_fmt,width,height,r_frame_rate,nb_frames \
  -of compact=p=0 footage/aurora.mp4
# codec_name=h264|profile=High|pix_fmt=yuvj420p|width=1920|height=1080|r_frame_rate=30/1|nb_frames=300

ffmpeg -hide_banner -i footage/embers.mp4 -af silencedetect=noise=-45dB:d=0.3 -f null -
# [silencedetect] silence_start: 4.010667
# [silencedetect] silence_end: 7.210729 | silence_duration: 3.200063
```

## Environment

| Requirement | Detail |
| --- | --- |
| WeftCut | Build from `main` per [`docs/setup.md`](https://github.com/UncleChair/WeftCut/blob/main/docs/setup.md): `npm install && npm run bootstrap && npm run dev`. The MCP catalog's schema typing landed 2026-08-04 — on older builds, clients coerce untyped nested fields to `type: string` and nested payloads arrive as JSON-encoded strings. |
| Project state | A new project, empty timeline. It seeds the two role-stamped, non-removable tracks the brief targets: `A roll` and `B roll`. |
| Agent client | Any streamable-HTTP MCP client — Claude Code, Codex, Cursor, Claude Desktop, or your own. |
| Paths | The brief addresses clips by absolute path; substitute `<REPO>` with your clone's absolute path (forward slashes are fine on Windows). |

## Transport and auth

WeftCut hosts the MCP server in the Electron main process: streamable HTTP on
`http://127.0.0.1:<auto-port>/mcp`, one session per `initialize` (`Mcp-Session-Id`
header), a 32-byte bearer enforced on every request, and DNS-rebinding protection
pinned to the loopback bind. Port and token persist in `<userData>/mcp_auth.json`,
so a saved snippet keeps working across restarts. **Settings → Agent** reveals both
and emits a ready-to-paste snippet per client.

| Client | Config file | Server entry shape |
| --- | --- | --- |
| Claude Code / Claude Desktop | `.mcp.json` (project) or `~/.claude.json` | `{"type":"http","url":…,"headers":{"Authorization":"Bearer …"}}` — a `url` entry without `type` is an error |
| Cursor | `~/.cursor/mcp.json` or `.cursor/mcp.json` | `url` + `headers`, no `type` field |
| Codex | `~/.codex/config.toml` | `[mcp_servers.weftcut]` table with `url` + `http_headers` |

```json
{
  "mcpServers": {
    "weftcut": {
      "type": "http",
      "url": "http://127.0.0.1:50831/mcp",
      "headers": { "Authorization": "Bearer 8f3a…" }
    }
  }
}
```

The bearer is a live capability on the running editor. `.gitignore` already excludes
`weftcut-mcp.json` and `.mcp.json`; rotate it from the same panel if it leaks.

## Execution

Substitute `<REPO>` in `prompts/aurora-ridge.md` (or the `zh-CN` variant) and hand
everything below the divider to the agent. The recorded session ran headless:

```sh
claude -p "$(cat prompts/aurora-ridge.md)" \
  --mcp-config weftcut-mcp.json --strict-mcp-config \
  --allowedTools "mcp__weftcut" \
  --model opus --max-turns 80
```

| Flag | Effect |
| --- | --- |
| `--strict-mcp-config` | Ignores user- and project-level MCP servers; the run sees only `weftcut`. |
| `--allowedTools "mcp__weftcut"` | Removes Bash/Read/Write/Web — the editor is the agent's only effector, so nothing off-timeline can fake the result. |
| `--max-turns 80` | Headroom over the brief's ~40-call budget. |

Every call lands on the live timeline; the app's log console tags each mutation with
its `Actor` (`User` vs `Agent { client }`).

## Reference run

Claude Code on Opus, single pass, no intervention:

| Metric | Value |
| --- | --- |
| `mcp__weftcut__*` tool calls | 38 |
| Resource reads (`project://tracks`, `project://current`) | 5 |
| Structured tool errors, all self-corrected | 3 |
| Output | 15.000 s sequence, 3 A-roll acts + 1 B-roll accent + motif + 3 captions |

Surface exercised: `import_media`, `add_video_layer`, `trim_layer`, `update_layer`,
`update_layer_params`, `add_transition`, `list_motifs`, `add_motif`, `set_keyframe`,
`smooth_keyframes`, `get_param_track`, `set_param_track`, `add_effect`,
`update_effect`, `detect_silences`, `apply_subtitles`, `add_marker`, `checkpoint`.

Editorial choices are non-deterministic across runs. For reference, that run cut
aurora at `src_in_us = 3_000_000 → src_out_us = 8_800_000` (containing the meteor),
with an 800 ms crossfade and a 700 ms wipe.

## Verification matrix

Read the result back with the `project://current` resource (any MCP client, or the
app's project panel). Each row is an assertion, not an impression.

| # | Requirement | Assertion on `project://current` | Observable in the UI |
| --- | --- | --- | --- |
| 1 | Three acts, A roll, ~5 s each, from 0 | `A roll` holds exactly 3 layers with `params.kind == "VideoClip"`; `t_start_us` ascends from `0`; final `t_end_us` ≤ `16_000_000`; adjacent acts overlap by exactly the transition `duration_us` | Three contiguous clips on A roll, total ≤ 16 s |
| 2 | Embers accent on B roll: eased fade, gentle blur | The B-roll clip layer has `params.opacity.mode == "Keyframed"` with ≥ 3 keyframes, endpoints `value == 0`, and non-`Linear` `interp.kind` on the ramps; `effects[]` contains `kind == "blur"` with `params.strength == {"mode":"Static","value":N}` | Opacity lane shows eased keyframes at both ends; the effect card exposes a non-default strength |
| 3 | Crossfade, then a directional wipe | `transitions[]` has length 2: `kind.kind == "Crossfade"`, then `kind.kind == "Wipe"` with a `direction` | Two transition badges on the A-roll cuts |
| 4 | Lower third with typed props | A `params.kind == "Motif"` layer with `motif_id == "lower-third"` and `props` = `{title:"Aurora Ridge", subtitle:"Cut by an agent over MCP", accent:"#6696E6"}`; it lands on an auto-created `Overlay` track | The motif renders the briefed strings in the accent colour |
| 5 | Push-in across act two | That layer's `params.transform.scale_x.mode == "Keyframed"`, `1 → 1.06`, matched on `scale_y` | `scale_x`/`scale_y` keyframe lanes; the preview pushes in |
| 6 | Three captions, spread out | Three `params.kind == "Text"` layers on an auto-created `Captions` track, distinct `content`, non-overlapping spans across the 15 s | Subtitles distributed along the timeline, not stacked at 0 |
| 7 | Scene labels on the clip layers | The three A-roll clip layers carry non-null `label` strings; paired audio layers legitimately keep `label: null` | Layer names read as scenes, not filenames or uuids |
| 8 | Marker and checkpoint | `markers[]` contains `{t_us: 0, label: "Agent cut v1", color: {…}}`; `project://history` lists a checkpoint of the same name | Marker on the ruler at 0; the checkpoint in history |
| — | The silence catch | The embers layer's `[src_in_us, src_out_us)` must not fall inside `[4_010_667, 7_210_729)` µs | Audible crackle on the accent — no dead air |

An empty `effects[].params` on row 2 is the interesting failure: a patch the server
accepted but never applied. Anything that doesn't hold is worth filing at
[UncleChair/WeftCut/issues](https://github.com/UncleChair/WeftCut/issues) with the
agent transcript and the app's log console output. The homepage replays the original
session with its full tool-call trace if you want a side-by-side.

## Media provenance

`tools/scenes.html` draws each scene as a pure function of time — `draw(t)`, scene
selected by URL hash — onto a 1920&times;1080 canvas, using seeded mulberry32 PRNG and
cosine-interpolated value noise, so frame *n* always rasterizes identically. The
frames were captured in a browser and muxed with ffmpeg over synthesized ambient
pads; the embers bed has the 3.2 s dead-air window spliced in deliberately. No
sampled footage, no third-party audio — the clips carry this repository's license.

## License

MIT, footage included. See [LICENSE](LICENSE).
