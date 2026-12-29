# WeftCut example projects

Example projects for [WeftCut](https://weftcut.com) and the downloads the app
fetches for them. Each example has its own folder holding its project folders;
pushing a tag `<example>-v<n>` packs them into `.wcpk` release assets
(`.github/workflows/release.yml`, `tools/pack-wcpk.mjs`).

<p align="center"><strong><a href="README.zh-CN.md">简体中文 →</a></strong></p>

| Folder | Example | Release |
| --- | --- | --- |
| [`agent-interact/`](agent-interact/) | **Threads**: a 60-second film an agent cuts inside WeftCut, from footage, music and two Motifs | [`agent-interact-v1`](https://github.com/WeftCut/example-project/releases/tag/agent-interact-v1) |
| [`legacy/aurora-ridge/`](legacy/aurora-ridge/) | The earlier MCP exercise behind the old homepage session. Will be removed once the homepage moves to Threads. | none |

The app downloads a release's packs itself (Help → Example Project: Threads…)
and checks each against the SHA-256 it ships with, so a pack in a release is
never replaced: a new cut is a new tag.

Code and Motifs written for these examples are MIT ([LICENSE](LICENSE)).
Footage and music keep their own licences; each example lists them in its
`CREDITS.md`.
