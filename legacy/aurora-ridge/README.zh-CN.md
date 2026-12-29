# WeftCut 示例项目 —— "Aurora Ridge"

可复现的 MCP 剪辑用例：四段视频素材、驱动
[weftcut.com](https://weftcut.com/zh/#demo) 首页 agent 会话的prompt原文，以及一张检查表。

<p align="center">
  <img src="footage/preview.webp" width="860" alt="四段素材的预览：aurora、ridgeline、lakeside、embers">
</p>

<p align="center"><strong><a href="README.md">English →</a></strong></p>

**验证内容** agent 只通过 MCP 工具驱动 app，不受任何人工干预，一遍跑
完可复现类似首页 agent 会话中的效果。

## 仓库内容

| 路径 | 说明 |
| --- | --- |
| `footage/*.mp4` | 4 段素材 —— 编码规格一致，每段各有一个检查位置 |
| `footage/preview.webp` | 文档中的素材预览图片 |
| `prompts/aurora-ridge.md` | agent 会话需求原文，需要替换占位符 `<REPO>` |
| `prompts/aurora-ridge.zh-CN.md` | 同一份需求的简体中文版 |
| `weftcut-mcp.example.json` | MCP 客户端配置模板 |
| `tools/scenes.html` | 素材来源 |

## 素材规格

四段素材规格统一：`mov,mp4` 容器，`h264` High@4.0 `yuvj420p` 1920&times;1080 @ 30/1
fps，300 帧，10.000 秒，`aac` LC 48 kHz 立体声约 161 kb/s；视频码率 0.68–2.09 Mb/s。
画面均为合成，且每段各埋了一个需要 agent 处理的检查点。

| 素材 | 场景 | 考察项目 |
| --- | --- | --- |
| [`aurora.mp4`](footage/aurora.mp4) | 山脊之上的极光、种子化星场、环境音；一颗流星划过，位于素材内 **6.20 s – 7.00 s** | 入出点选择是否准确 |
| [`ridgeline.mp4`](footage/ridgeline.mp4) | 层叠山脊后的日出、流动薄雾、飞鸟、渐强的暖调环境音 | `scale_x`/`scale_y` 参数轨（素材缩放） |
| [`lakeside.mp4`](footage/lakeside.mp4) | 黄昏镜面湖、满月、水面月光带、前景芦苇、平静的环境音 | 划像转场 |
| [`embers.mp4`](footage/embers.mp4) | 画外火源上方的散景火星、柴火噼啪声，音频电平在 **4.010667 s 到 7.210729 s** 之间低于 −45 dBFS（共 3.200063 s） | 静音检测与裁切 |

检验素材规格和几个时间点：

```sh
ffprobe -v error -select_streams v:0 \
  -show_entries stream=codec_name,profile,pix_fmt,width,height,r_frame_rate,nb_frames \
  -of compact=p=0 footage/aurora.mp4
# codec_name=h264|profile=High|pix_fmt=yuvj420p|width=1920|height=1080|r_frame_rate=30/1|nb_frames=300

ffmpeg -hide_banner -i footage/embers.mp4 -af silencedetect=noise=-45dB:d=0.3 -f null -
# [silencedetect] silence_start: 4.010667
# [silencedetect] silence_end: 7.210729 | silence_duration: 3.200063
```

## 运行环境

| 前置条件 | 细节 |
| --- | --- |
| WeftCut | 可启动的任意最新版本 app |
| 工程状态 | 新建空时间线工程即可。 |
| Agent 客户端 | 任何支持 streamable HTTP 的 MCP 客户端 —— Codex、Claude Code、Cursor，或者你自己写的。 |
| 路径 | 需求文本用绝对路径引用素材，把 `<REPO>` 换成你本地克隆里 `legacy/aurora-ridge` 目录的绝对路径。 |

## 连接 Agent

**设置 → 代理** 复制 prompt 指派 Agent 自行连接或自行设置对应客户端的 MCP 配置文件

## 运行方式

把 `prompts/aurora-ridge.zh-CN.md`（或英文版）里的 `<REPO>` 替换掉，再把分割线以下的
内容整段交给 agent，下面以 claude code 为例。

```sh
claude -p "$(cat prompts/aurora-ridge.md)" \
  --mcp-config weftcut-mcp.json --strict-mcp-config \
  --allowedTools "mcp__weftcut" \
  --model opus --max-turns 80
```

| 参数 | 作用 |
| --- | --- |
| `--strict-mcp-config` | 忽略用户级和项目级的 MCP 服务器，只使用 `weftcut`。 |
| `--allowedTools "mcp__weftcut"` | 关掉 Bash/Read/Write/Web —— 编辑器是 agent 唯一能动的东西，防止其他工具的绕路实现。 |
| `--max-turns 80` | 需求大约需要 40 次调用，你也可以预留更大的余量。 |

每次 MCP 工具调用都会实时显示在时间线上，应用的日志控制台也会有相应记录。

## 示例的运行参考

Claude Code + Opus：

| 指标 | 数值 |
| --- | --- |
| `mcp__weftcut__*` 工具调用 | 38 |
| 资源读取（`project://tracks`、`project://current`） | 5 |
| 结构化工具报错（自行修正） | 3 |
| 产出 | 15.000 秒序列，3 段 A roll + 1 段 B roll 点缀 + motif + 3 条字幕 |

调用的工具：`import_media`、`add_video_layer`、`trim_layer`、`update_layer`、
`update_layer_params`、`add_transition`、`list_motifs`、`add_motif`、`set_keyframe`、
`smooth_keyframes`、`get_param_track`、`set_param_track`、`add_effect`、
`update_effect`、`detect_silences`、`apply_subtitles`、`add_marker`、`checkpoint`。

每个 Agent 每次在剪辑上的取舍会略有差别。示例的结果如下：aurora 切在
`src_in_us = 3_000_000 → src_out_us = 8_800_000`（把流星包进去了），交叉溶解 800 ms，
划像 700 ms。

## 验证清单

| # | 需求 | 界面上的表现 |
| --- | --- | --- |
| 1 | 三个段落，都在 A roll，各约 5 秒，从 0 开始 | `A roll` 上恰好 3 个视频的图层，依次排列，相邻段落包含转场，总长 ≤ 16 秒 |
| 2 | embers 点缀在 B roll：带缓动的淡入淡出 + 轻微模糊 | B roll 上的素材图层透明度关键帧不少于 3 个，首尾完全透明，且两端是带缓动的关键帧，并包含模糊效果 |
| 3 | 先交叉溶解，再一个有方向的划像 | A roll 的两个剪切点上各有一个转场标记 |
| 4 | 下三分之一字幕条 | 时间线上存在 Motif 图层，置于自动新建的 `Overlay` 轨道上，并且预览中用强调色渲染出需求里写的文案 |
| 5 | 第二段推镜 | 该图层包含`X、Y 缩放`两条关键帧轨道；预览里画面缓慢推近 |
| 6 | 三条字幕 | 自动新建的轨道上有 3 个文字图层，内容各不相同，时间区间在 15 秒里互不重叠 |
| 7 | 素材图层带场景名 | 图层名写的是场景，不是文件名或其他内容 |
| 8 | 标记 + 检查点 | 标尺 0 处有一个标记；历史里存在检查点 |
| — | 静音 | embers 图层的点缀段能听见柴火声，没有一段没声音的空白 |

如果有任何不一致的表现，欢迎带上 agent 的对话记录和应用日志控制台的输出提问
[UncleChair/WeftCut/issues](https://github.com/UncleChair/WeftCut/issues) 。你也可以对照首页的回放记录和工具调用轨迹。

## 素材来源

从 `tools/scenes.html` 逐帧抓取，再用 ffmpeg 和合成的环境音一起封装。未使用任何实拍素材和第三方音频。

## 许可

MIT，仓库内全部内容遵循相同许可。见 [LICENSE](LICENSE)。
