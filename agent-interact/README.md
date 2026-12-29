# Threads: a person and an agent make a film together

A 60-second film about making things with an agent, cut entirely inside
WeftCut by an agent: Bach's Prelude in C minor cut on bar lines, a descent in
scale from the galaxy to a waterfall, and a blue line that runs through every
shot into the WeftCut logo.

<p align="center"><strong><a href="README.zh-CN.md">简体中文 →</a></strong></p>

## Two projects

| Folder | Pack | What it is |
| --- | --- | --- |
| [`threads/`](threads/) | `Threads.wcpk` | The finished cut. Open it to watch, or take it apart. |
| [`threads-materials/`](threads-materials/) | `Threads-materials.wcpk` | The same footage, music and Motifs (`weft-cosmos`, `weft-loom`, `weft-type`) on an empty timeline, for your agent to cut. |

The folders are the projects themselves; each release packs them into the
`.wcpk` files of the [`agent-interact-v1` release](https://github.com/WeftCut/example-project/releases/tag/agent-interact-v1).

## Open it

- **In WeftCut:** Help → Example Project: Threads…, or the line under New /
  Open on the start screen. The app downloads the pack, checks its SHA-256 and
  opens a copy. Choosing "Let your agent cut it" adds a walkthrough: trust the
  project's Motifs, connect your agent, copy the prompt, watch it cut, reply to
  its tack.
- **By hand:** download a pack from the release, or clone this repository, and
  open the pack or the project folder with File → Open.

The projects carry Motifs, which run code, so WeftCut asks before it runs them.
Trusting the project is part of working with WeftCut: your agent will write
Motifs too.

## Cutting it with your agent

The prompt is in [`PROMPT.md`](PROMPT.md) ([中文](PROMPT.zh-CN.md)). It states
intent and leaves the craft to the agent, so every run differs. With Claude
Opus 5.5 a run takes about 30 minutes and uses your agent's quota.

## Credits

See [`CREDITS.md`](CREDITS.md). The film's end credits carry them; keep them if
you cut your own version.
