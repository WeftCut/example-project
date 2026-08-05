# WeftCut 示例项目 —— "Aurora Ridge"

一套可以照着跑一遍的 MCP 剪辑用例：四段合成素材、驱动
[weftcut.com](https://weftcut.com) 上那次 agent 会话的需求原文，以及一张把产出的工程
数据和文中说法逐条对上的断言表。

<p align="center">
  <img src="footage/preview.webp" width="860" alt="四段素材的四宫格预览：aurora、ridgeline、lakeside、embers">
</p>

<p align="center"><strong><a href="README.md">English →</a></strong></p>

**要验证的说法。** 一个无头 agent 只通过 MCP 工具驱动
[WeftCut](https://github.com/UncleChair/WeftCut)，时间线上不接受任何人工干预，一遍跑
完就搭出一条 15 秒 / 1920&times;1080 / 30 fps 的序列：A roll 上三个段落、两个转场、打
了关键帧的不透明度与缩放参数轨、一个模糊效果、一个 props 类型完整的 motif、三条字幕
图层、一次由静音检测决定的裁剪，外加一个标记和一个检查点。这个仓库提供的就是在本地把
那次运行重跑一遍、再对着工程数据逐条核对的全部材料。

## 仓库内容

| 路径 | 说明 |
| --- | --- |
| `footage/*.mp4` | 4 段素材 —— 编码规格完全一致，每段各埋了一个难点 |
| `footage/preview.webp` | 由素材生成的四宫格预览动图（960&times;540、12 fps），只用于文档 |
| `prompts/aurora-ridge.md` | 需求原文，与录制那次逐字一致；唯一要替换的占位符是 `<REPO>` |
| `prompts/aurora-ridge.zh-CN.md` | 同一份需求的简体中文版 |
| `weftcut-mcp.example.json` | MCP 客户端配置模板（streamable HTTP + bearer） |
| `tools/scenes.html` | 素材就是用它逐帧渲染出来的，结果可复现 |

## 素材规格

四段素材规格统一：`mov,mp4` 容器，`h264` High@4.0 `yuvj420p` 1920&times;1080 @ 30/1
fps，300 帧，10.000 秒，`aac` LC 48 kHz 立体声约 161 kb/s；视频码率 0.68–2.09 Mb/s。
画面全是合成的，每段各埋了一个需求会逼着 agent 处理的难点。

| 素材 | 场景 | 埋的难点 | 考察什么 |
| --- | --- | --- | --- |
| [`aurora.mp4`](footage/aurora.mp4) | 山脊之上的极光、种子化星场、环境音 | 一颗流星划过，位于素材内 **6.20 s – 7.00 s** | 入出点是不是有意识地挑的 |
| [`ridgeline.mp4`](footage/ridgeline.mp4) | 层叠山脊后的日出、流动薄雾、飞鸟、渐强的暖调环境音 | 全程缓慢运动，没有现成的剪切点 | `scale_x`/`scale_y` 参数轨（推镜） |
| [`lakeside.mp4`](footage/lakeside.mp4) | 黄昏镜面湖、满月、水面月光带、前景芦苇、平静的环境音 | 画面近乎静止，剪得不好一眼就看得出来 | 作为划像转场的入场图层 |
| [`embers.mp4`](footage/embers.mp4) | 画外火源上方的散景火星、柴火噼啪声 | 音频电平在 **4.010667 s 到 7.210729 s** 之间低于 −45 dBFS（共 3.200063 s） | `detect_silences` → 裁剪/切分 |

规格和那段静音，开始之前都可以自己先验一遍：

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
| WeftCut | 按 [`docs/setup.md`](https://github.com/UncleChair/WeftCut/blob/main/docs/setup.md) 从 `main` 构建：`npm install && npm run bootstrap && npm run dev`。工具目录的 schema 类型标注是 2026-08-04 才落地的——更早的构建上，客户端会把没标类型的嵌套字段当成 `type: string`，嵌套负载会以 JSON 字符串的形式送过去。 |
| 工程状态 | 新建工程，时间线是空的。需求要用的两条轨道 `A roll` 和 `B roll` 是预置的：带角色标记，也删不掉。 |
| Agent 客户端 | 任何支持 streamable HTTP 的 MCP 客户端 —— Claude Code、Codex、Cursor、Claude Desktop，或者你自己写的。 |
| 路径 | 需求文本用绝对路径引用素材，把 `<REPO>` 换成你本地克隆目录的绝对路径（Windows 上写正斜杠也行）。 |

## 传输与鉴权

WeftCut 的 MCP 服务器跑在 Electron 主进程里：streamable HTTP 监听
`http://127.0.0.1:<自动分配端口>/mcp`，每次 `initialize` 开一个会话（靠
`Mcp-Session-Id` 头区分），每个请求都要校验 32 字节的 bearer，DNS-rebinding 防护也锁
在 loopback 上。端口和 token 存在 `<userData>/mcp_auth.json` 里，所以配置片段存下来，
重启之后还能用。**设置 → Agent** 里能看到这两项，并按客户端生成可以直接粘贴的片段。

| 客户端 | 配置文件 | 服务器条目怎么写 |
| --- | --- | --- |
| Claude Code / Claude Desktop | `.mcp.json`（项目级）或 `~/.claude.json` | `{"type":"http","url":…,"headers":{"Authorization":"Bearer …"}}` —— 只写 `url` 不写 `type` 会直接报错 |
| Cursor | `~/.cursor/mcp.json` 或 `.cursor/mcp.json` | `url` + `headers`，不要写 `type` |
| Codex | `~/.codex/config.toml` | `[mcp_servers.weftcut]` 表，配 `url` + `http_headers` |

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

拿到这个 bearer，就等于拿到正在运行的编辑器的完整控制权。`.gitignore` 里已经排除了
`weftcut-mcp.json` 和 `.mcp.json`；万一泄漏，在同一个面板里换一个就行。

## 运行方式

把 `prompts/aurora-ridge.zh-CN.md`（或英文版）里的 `<REPO>` 替换掉，再把分割线以下的
内容整段交给 agent。录制那次是无头跑的：

```sh
claude -p "$(cat prompts/aurora-ridge.md)" \
  --mcp-config weftcut-mcp.json --strict-mcp-config \
  --allowedTools "mcp__weftcut" \
  --model opus --max-turns 80
```

| 参数 | 作用 |
| --- | --- |
| `--strict-mcp-config` | 忽略用户级和项目级的 MCP 服务器，这次运行只看得见 `weftcut`。 |
| `--allowedTools "mcp__weftcut"` | 关掉 Bash/Read/Write/Web —— 编辑器是 agent 唯一能动的东西，时间线之外的手段没法伪造结果。 |
| `--max-turns 80` | 这份需求大约需要 40 次调用，留出余量。 |

每次调用都会实时落在时间线上；应用的日志控制台会给每次改动标上 `Actor`，区分 `User`
和 `Agent { client }`。

## 一次参考运行

Claude Code + Opus，一遍过，全程没有人工干预：

| 指标 | 数值 |
| --- | --- |
| `mcp__weftcut__*` 工具调用 | 38 |
| 资源读取（`project://tracks`、`project://current`） | 5 |
| 结构化工具报错（都自己改对了） | 3 |
| 产出 | 15.000 秒序列，3 段 A roll + 1 段 B roll 点缀 + motif + 3 条字幕 |

那次用到的工具：`import_media`、`add_video_layer`、`trim_layer`、`update_layer`、
`update_layer_params`、`add_transition`、`list_motifs`、`add_motif`、`set_keyframe`、
`smooth_keyframes`、`get_param_track`、`set_param_track`、`add_effect`、
`update_effect`、`detect_silences`、`apply_subtitles`、`add_marker`、`checkpoint`。

剪辑上的取舍每次都不一样。那一次的结果可以拿来做参照：aurora 切在
`src_in_us = 3_000_000 → src_out_us = 8_800_000`（把流星包进去了），交叉溶解 800 ms，
划像 700 ms。

## 验证清单

用 `project://current` 资源把结果读回来（任何 MCP 客户端都行，也可以直接看应用的工程
面板）。下面每一行都能判定对错，不是主观感受。

| # | 需求 | 对 `project://current` 的断言 | 界面上的对应现象 |
| --- | --- | --- | --- |
| 1 | 三个段落，都在 A roll，各约 5 秒，从 0 开始 | `A roll` 上恰好 3 个 `params.kind == "VideoClip"` 的图层；`t_start_us` 依次递增，第一个是 `0`；最后一个 `t_end_us` ≤ `16_000_000`；相邻段落的重叠量正好等于转场的 `duration_us` | A roll 上三段首尾相接，总长 ≤ 16 秒 |
| 2 | embers 点缀在 B roll：带缓动的淡入淡出 + 轻微模糊 | B roll 上那个素材图层：`params.opacity.mode == "Keyframed"`，关键帧不少于 3 个，首尾两个 `value == 0`，两端斜坡的 `interp.kind` 不是 `Linear`；`effects[]` 里有 `kind == "blur"`，且 `params.strength == {"mode":"Static","value":N}` | 不透明度轨道两端是带缓动的关键帧；效果卡片上的强度不是默认值 |
| 3 | 先交叉溶解，再一个有方向的划像 | `transitions[]` 长度为 2：先 `kind.kind == "Crossfade"`，再 `kind.kind == "Wipe"` 且带 `direction` | A roll 的两个剪切点上各有一个转场标记 |
| 4 | 下三分之一字幕条，props 类型正确 | 有一个 `params.kind == "Motif"` 的图层，`motif_id == "lower-third"`，`props` 为 `{title:"Aurora Ridge", subtitle:"Cut by an agent over MCP", accent:"#6696E6"}`；它落在自动建出来的 `Overlay` 轨道上 | motif 用强调色渲染出需求里写的文案 |
| 5 | 第二段推镜 | 该图层 `params.transform.scale_x.mode == "Keyframed"`，`1 → 1.06`，`scale_y` 上同步一份 | `scale_x`/`scale_y` 两条关键帧轨道；预览里画面缓慢推近 |
| 6 | 三条字幕，分散排布 | 自动建出来的 `Captions` 轨道上有 3 个 `params.kind == "Text"` 的图层，`content` 各不相同，时间区间在 15 秒里互不重叠 | 字幕沿时间线铺开，而不是全堆在 0 秒 |
| 7 | 素材图层带场景名 | A roll 上那三个素材图层的 `label` 不为 null；跟它们配对的音频图层保持 `label: null` 是正常的 | 图层名写的是场景，不是文件名或 uuid |
| 8 | 标记 + 检查点 | `markers[]` 里有 `{t_us: 0, label: "Agent cut v1", color: {…}}`；`project://history` 里有同名检查点 | 标尺 0 处有一个标记；历史里有那个检查点 |
| — | 静音这道难点 | embers 图层的 `[src_in_us, src_out_us)` 不能落在 `[4_010_667, 7_210_729)` µs 里 | 点缀段能听见柴火声，没有一段没声音的空白 |

第 2 行里 `effects[].params` 为空是最值得留意的失败形态：patch 服务端收下了，但没真正
生效。有对不上的地方，欢迎带上 agent 的对话记录和应用日志控制台的输出去
[UncleChair/WeftCut/issues](https://github.com/UncleChair/WeftCut/issues) 提一条。想
左右对照的话，首页有那次会话的完整回放和全部工具调用轨迹。

## 素材来源

`tools/scenes.html` 把每个场景写成了时间的纯函数 —— `draw(t)`，画哪个场景由 URL hash
决定 —— 画在 1920&times;1080 的 canvas 上，随机数用种子化的 mulberry32，噪声用余弦插
值的 value noise，所以第 *n* 帧每次渲染出来都一模一样。帧是在浏览器里抓的，再用
ffmpeg 和合成的环境音一起封装；embers 的声音里那 3.2 秒空白是刻意拼进去的。没有用任
何实拍素材和第三方音频，所以这些素材沿用本仓库的许可协议。

## 许可

MIT，素材也一样。见 [LICENSE](LICENSE)。
