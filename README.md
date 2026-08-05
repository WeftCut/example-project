# WeftCut example project — "Aurora Ridge"

[简体中文](README.zh-CN.md)

The footage and the brief behind the agent session on [weftcut.com](https://weftcut.com).
That homepage claims a headless agent cut a 15-second teaser inside
[WeftCut](https://github.com/UncleChair/WeftCut) over MCP — imports, placement,
split/trim, two transitions, a lower third, keyframed fades and a push-in, a blur,
silence detection, captions, a marker, a checkpoint. This repo is how you check
that claim yourself: same four clips, same prompt, your own machine, your own agent.

```
footage/aurora.mp4        the four demo clips (1920x1080 @ 30fps, 10s each, with audio)
footage/ridgeline.mp4
footage/lakeside.mp4
footage/embers.mp4
prompts/aurora-ridge.md   the brief handed to the agent — paste it verbatim
prompts/aurora-ridge.zh-CN.md   the same brief in Simplified Chinese
weftcut-mcp.example.json  MCP client config template (fill in port + token)
tools/scenes.html         how the footage was generated (see "The footage" below)
```

## The footage

Four synthetic clips, deliberately built to exercise editing decisions rather than
to look like stock B-roll. All 1920x1080, h264, 30fps, exactly 10.000s, AAC stereo
48 kHz.

| Clip | Content | Why it's there |
| --- | --- | --- |
| `aurora.mp4` | Aurora curtains over a mountain ridge, drifting stars, ambient pad | A shooting star crosses at **6.2s–7.0s** — the agent has to pick a source window that catches it |
| `ridgeline.mp4` | Sunrise behind layered ridges, mist, birds, warm swelling pad | The act that gets the keyframed push-in |
| `lakeside.mp4` | Dusk mirror-lake, full moon, shimmer path, reeds, calm pad | The closing act, arrives through a directional wipe |
| `embers.mp4` | Bokeh embers rising from a campfire below frame, crackle audio | Its audio goes **fully dead from 4.01s to 7.21s (3.20s)** — the agent must find that gap with `detect_silences` and keep a slice that isn't silent |

The dead air is real, and you can confirm it before you start:

```sh
ffmpeg -hide_banner -i footage/embers.mp4 -af silencedetect=noise=-45dB:d=0.3 -f null -
# → silence_start: 4.010667 / silence_end: 7.210729 | silence_duration: 3.200063
```

Every frame is deterministic canvas art: `tools/scenes.html` paints each scene as a
pure function of time (`draw(t)`, one scene per URL hash), the frames were rendered
in a browser and assembled with ffmpeg over synthesized pads. No third-party assets, no licensing questions — the
clips ship under this repo's MIT license, so reuse them in your own tests freely.

## Before you run

1. **WeftCut, running.** Build it from `main` per
   [`docs/setup.md`](https://github.com/UncleChair/WeftCut/blob/main/docs/setup.md)
   (`npm install && npm run bootstrap && npm run dev`).
2. **A fresh project.** A new project seeds the two tracks the brief expects,
   **A roll** and **B roll**. Leave the timeline empty — the agent starts at 0s.
3. **An agent client** that speaks MCP over streamable HTTP: Claude Code, Codex,
   Cursor, Claude Desktop, or your own client.
4. **This repo cloned locally.** The prompt refers to the clips by absolute path.

## Connect your agent

WeftCut serves MCP on `http://127.0.0.1:<auto-port>/mcp`, guarded by a bearer token.
Open **Settings → Agent** in the app: it shows the URL and the token (click to
reveal) and copies a ready-to-paste config for Codex, Claude, Cursor, or a generic
client. Either use that button, or fill in `weftcut-mcp.example.json` yourself:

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

Notes worth knowing: Claude clients reject a `url` entry without `"type": "http"`;
Cursor and generic clients take `url` + `headers` and no `type`; Codex wants a
`[mcp_servers.weftcut]` TOML table with `url` + `http_headers`. The port and token
persist across restarts in the app's user-data dir, so a saved snippet keeps
working. Don't commit your filled-in config — `.gitignore` already covers
`weftcut-mcp.json` and `.mcp.json`.

## Run the brief

Open `prompts/aurora-ridge.md` (or `prompts/aurora-ridge.zh-CN.md`), replace every
`<REPO>` with the absolute path of your clone, and hand the text below the divider
to your agent. Then watch the editor — every call lands on the timeline live.

The recorded session on weftcut.com was headless Claude Code, which you can
reproduce with:

```sh
claude -p "$(cat prompts/aurora-ridge.md)" \
  --mcp-config weftcut-mcp.json --strict-mcp-config \
  --allowedTools "mcp__weftcut" \
  --model opus --max-turns 80
```

`--strict-mcp-config` keeps your other MCP servers out of the run, and the
`--allowedTools` filter keeps the agent inside the editor — no shell, no file
edits, nothing but the 40-odd `weftcut` tools.

## What a good run looks like

Our reference run (Claude Code on Opus, one pass, no human intervention): **38
`weftcut` tool calls plus 5 resource reads, 3 errors it recovered from on its
own**, producing a ~15s cut. Expect the same order of magnitude, and expect the
specific creative choices — where the shooting star sits, how long the crossfade
runs — to differ every time. The tools exercised across the brief:

`import_media`, `add_video_layer`, `trim_layer`, `update_layer`,
`update_layer_params`, `add_transition`, `list_motifs`, `add_motif`,
`set_keyframe`, `smooth_keyframes`, `get_param_track`, `set_param_track`,
`add_effect`, `update_effect`, `detect_silences`, `apply_subtitles`, `add_marker`,
`checkpoint`, plus the `project://tracks` and `project://current` resources.

## Verify the result

Each brief item maps to something you can see in the app. This is the actual
promise-vs-implementation checklist:

| # | Brief | Check in the app |
| --- | --- | --- |
| 1 | Three acts, ~5s each, back to back from 0s | A roll holds aurora → ridgeline → lakeside with no gaps; total ≤ 16s |
| 2 | Embers on B roll, eased opacity fade, gentle blur | B roll slice sits under the first half; the opacity lane shows eased keyframes at both ends; the layer's effect chain has a blur with a non-default `strength` |
| 3 | Crossfade, then a directional wipe | Two transition badges on the A roll cuts — `Crossfade`, then `Wipe` with a direction |
| 4 | Lower third, correct props | The motif renders "Aurora Ridge" / "Cut by an agent over MCP" in `#6696E6` |
| 5 | Push-in on act two | `scale_x`/`scale_y` keyframe lanes run 1 → 1.06 across the act; the preview pushes in |
| 6 | Three captions | Subtitles appear spread across the teaser, not stacked at 0s |
| 7 | Scene labels | Layer names read "Night sky" / "First light" / "Still water" / "Embers", not filenames or uuids |
| 8 | Marker + checkpoint | A marker named "Agent cut v1" at 0s; the same name in the history checkpoint list |
| — | The silence catch | Play the embers slice: it must have audible crackle, i.e. the agent avoided 4.01s–7.21s |

Press play. If the timeline reads as a 15-second teaser and the checklist holds,
the claim held on your machine too.

Something didn't hold? That's the useful outcome — file it against the product with
your agent's transcript and the app's log console output:
[UncleChair/WeftCut/issues](https://github.com/UncleChair/WeftCut/issues). To
compare against ours, the homepage plays the original session end to end with the
full tool-call transcript beside it.

## License

MIT, footage included. See [LICENSE](LICENSE).
