# Threads：人和 agent 一起做一部片子

一部讲"和 agent 一起创作"的 60 秒短片，由 agent 完全在 WeftCut 里剪成：巴赫 C 小调前奏曲卡在小节线上剪辑，
画面从银河一路下降到瀑布，一条蓝色细线贯穿每个镜头，最后汇成 WeftCut 的 logo。

<p align="center"><strong><a href="README.md">English →</a></strong></p>

## 两个工程

| 目录 | 工程包 | 内容 |
| --- | --- | --- |
| [`threads/`](threads/) | `Threads.wcpk` | 剪好的成片，可以直接看，也可以拆开研究。 |
| [`threads-materials/`](threads-materials/) | `Threads-materials.wcpk` | 同样的素材、音乐和 Motif（`weft-cosmos`、`weft-loom`、`weft-type`），时间线是空的，留给你的 agent 来剪。 |

目录就是工程本身；每次发 release 时把它们打成 [`agent-interact-v1` release](https://github.com/WeftCut/example-project/releases/tag/agent-interact-v1) 里的 `.wcpk`。

## 打开方式

- **在 WeftCut 里：** 帮助 → 示例项目：Threads…，或启动页新建/打开下方那行链接。app 会下载工程包、
  校验 SHA-256，再打开一份副本。选"让你的 agent 来剪"会附带分步引导：信任工程的 Motif、连接 agent、
  复制 prompt、看它剪、回复它留的 tack。
- **手动：** 从 release 下载工程包，或 clone 这个仓库，用 文件 → 打开 打开工程包或工程目录。

工程里带有 Motif，Motif 会运行代码，所以 WeftCut 运行前会先问你。信任工程是用 WeftCut 工作的一部分：
你的 agent 也会写 Motif。

## 让 agent 来剪

prompt 在 [`PROMPT.zh-CN.md`](PROMPT.zh-CN.md)（[English](PROMPT.md)）。它只讲意图，细节交给 agent，
所以每次结果都不一样。用 Claude Opus 5.5 大约 30 分钟，会消耗你的 agent 用量。

## 署名

见 [`CREDITS.md`](CREDITS.md)。片尾字幕里带有这些署名；如果你剪自己的版本，请保留。
