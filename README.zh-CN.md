# WeftCut 示例项目

[WeftCut](https://weftcut.com) 的示例项目，以及 app 为它们下载的文件。每个示例一个目录，里面放展开的工程；
推送 `<示例>-v<n>` 形式的 tag 时，workflow 会把它们打成 `.wcpk` 放进 release
（`.github/workflows/release.yml`、`tools/pack-wcpk.mjs`）。

<p align="center"><strong><a href="README.md">English →</a></strong></p>

| 目录 | 示例 | Release |
| --- | --- | --- |
| [`agent-interact/`](agent-interact/) | **Threads**：agent 在 WeftCut 里用素材、音乐和两个 Motif 剪出的 60 秒短片 | [`agent-interact-v1`](https://github.com/WeftCut/example-project/releases/tag/agent-interact-v1) |
| [`legacy/aurora-ridge/`](legacy/aurora-ridge/) | 旧主页那段 agent 会话用的 MCP 练习。主页换成 Threads 之后删除。 | 无 |

app 会自己下载 release 里的工程包（帮助 → 示例项目：Threads…），并用内置的 SHA-256 校验，
所以 release 里的包不会被替换：剪了新版本就发新 tag。

为这些示例写的代码和 Motif 采用 MIT（[LICENSE](LICENSE)）。素材和音乐保留各自的许可，
每个示例在自己的 `CREDITS.md` 里列出。
