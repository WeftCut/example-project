# WeftCut 示例项目 —— "Aurora Ridge"

一套可复现的 MCP 剪辑固件（fixture）：四段合成素材、驱动
[weftcut.com](https://weftcut.com) 上那次 agent 会话的原版需求文本，以及一张用来把
产出的工程状态与宣称逐条对齐的断言表。

<p align="center">
  <img src="footage/preview.webp" width="860" alt="四段素材的 2x2 预览：aurora、ridgeline、lakeside、embers">
  <br>
  <sub>四段素材各取前 8 秒，2&times;2 拼贴，12 fps，无声
  （<code>footage/preview.webp</code>，派生文件）。原始素材在 <a href="footage/"><code>footage/</code></a>。</sub>
</p>

<p align="center"><strong><a href="README.md">English →</a></strong></p>

**被检验的宣称。** 一个无头 agent，只通过 MCP 工具面驱动
[WeftCut](https://github.com/UncleChair/WeftCut)，在时间线上没有任何人工介入的前提下
一次成型地搭出一条 15 秒 / 1920&times;1080 / 30 fps 的序列：三段式 A roll、两个转场、
关键帧化的不透明度与缩放参数轨、一个模糊效果、一个带类型化 props 的 motif、三条字幕
图层、一次由静音检测驱动的裁剪，外加一个标记和一个检查点。本仓库就是用来在本地复现
那次运行、并对着工程文档验证产出的固件集。

## 仓库内容

| 路径 | 说明 |
| --- | --- |
| `footage/*.mp4` | 4 段素材 —— 流规格完全一致，每段埋了一个考点 |
| `footage/preview.webp` | 派生的拼贴预览（960&times;540、12 fps、动图），仅用于文档 |
| `prompts/aurora-ridge.md` | 需求原文，与录制那次逐字一致；唯一的占位符是 `<REPO>` |
| `prompts/aurora-ridge.zh-CN.md` | 同一份需求的简体中文版 |
| `weftcut-mcp.example.json` | MCP 客户端配置模板（streamable HTTP + bearer） |
| `tools/scenes.html` | 素材栅格化所用的确定性渲染器 |

## 素材规格

四段素材统一为：`mov,mp4` 容器，`h264` High@4.0 `yuvj420p` 1920&times;1080 @ 30/1 fps，
300 帧，10.000 秒，`aac` LC 48 kHz 立体声约 161 kb/s；视频码率 0.68–2.09 Mb/s。
画面都是合成的，每段各埋了一个需求会逼 agent 处理的考点。

| 素材 | 场景 | 埋的考点 | 考察什么 |
| --- | --- | --- | --- |
| [`aurora.mp4`](footage/aurora.mp4) | 山脊上的极光帷幕、种子化星场、环境 pad | 流星划过，素材相对时间 **6.20 s – 7.00 s** | 是否有意识地挑入出点 |
| [`ridgeline.mp4`](footage/ridgeline.mp4) | 层叠山脊后的日出、薄雾、飞鸟、渐强 pad | 连续慢速运动，没有天然剪切点 | `scale_x`/`scale_y` 参数轨（推镜） |
| [`lakeside.mp4`](footage/lakeside.mp4) | 黄昏镜面湖、月亮、水面月光带、芦苇、平静 pad | 画面近乎静止，烂剪点无处藏 | 作为划像转场的入场图层 |
| [`embers.mp4`](footage/embers.mp4) | 画外火源之上的散景火星、柴火噼啪垫音 | 音频电平在 **4.010667 s 到 7.210729 s** 之间低于 −45 dBFS（时长 3.200063 s） | `detect_silences` → 裁剪/切分 |

两个考点在开始之前都可以自行验证：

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
| WeftCut | 按 [`docs/setup.md`](https://github.com/UncleChair/WeftCut/blob/main/docs/setup.md) 从 `main` 构建：`npm install && npm run bootstrap && npm run dev`。MCP 目录的 schema 类型化是 2026-08-04 落地的——在更早的构建上，客户端会把未标类型的嵌套字段强制成 `type: string`，嵌套负载会以 JSON 字符串形式抵达。 |
| 工程状态 | 新建工程、空时间线。它会自动播下需求要用的两条带角色标记、不可删除的轨道：`A roll` 与 `B roll`。 |
| Agent 客户端 | 任意支持 streamable HTTP 的 MCP 客户端 —— Claude Code、Codex、Cursor、Claude Desktop，或你自己写的。 |
| 路径 | 需求文本用绝对路径引用素材；把 `<REPO>` 替换成你克隆目录的绝对路径（Windows 上用正斜杠也可以）。 |

## 传输与鉴权

WeftCut 把 MCP 服务器托管在 Electron 主进程里：streamable HTTP，监听
`http://127.0.0.1:<自动端口>/mcp`，每次 `initialize` 建一个会话（`Mcp-Session-Id`
头），每个请求都强制校验 32 字节 bearer，并且 DNS-rebinding 防护锁定在 loopback 绑定
上。端口与 token 持久化在 `<userData>/mcp_auth.json`，所以存下来的配置片段重启后依然
有效。**设置 → Agent** 面板可以显示两者，并按客户端产出可直接粘贴的片段。

| 客户端 | 配置文件 | 服务器条目形状 |
| --- | --- | --- |
| Claude Code / Claude Desktop | `.mcp.json`（项目级）或 `~/.claude.json` | `{"type":"http","url":…,"headers":{"Authorization":"Bearer …"}}` —— 只写 `url` 不写 `type` 会报错 |
| Cursor | `~/.cursor/mcp.json` 或 `.cursor/mcp.json` | `url` + `headers`，不要 `type` 字段 |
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

这个 bearer 等于运行中编辑器的一把实时权限。`.gitignore` 已经排除了
`weftcut-mcp.json` 和 `.mcp.json`；万一泄漏，在同一个面板里轮换即可。

## 执行

把 `prompts/aurora-ridge.zh-CN.md`（或英文版）里的 `<REPO>` 替换掉，然后把分割线以下
的全部内容交给 agent。录制那次是无头跑的：

```sh
claude -p "$(cat prompts/aurora-ridge.md)" \
  --mcp-config weftcut-mcp.json --strict-mcp-config \
  --allowedTools "mcp__weftcut" \
  --model opus --max-turns 80
```

| 参数 | 作用 |
| --- | --- |
| `--strict-mcp-config` | 忽略用户级与项目级的 MCP 服务器，本次运行只看得见 `weftcut`。 |
| `--allowedTools "mcp__weftcut"` | 摘掉 Bash/Read/Write/Web —— 编辑器是 agent 唯一的执行器，任何时间线之外的手段都无法伪造结果。 |
| `--max-turns 80` | 相对这份需求约 40 次调用的预算留出余量。 |

每一次调用都会落在实时时间线上；应用的日志控制台会给每次变更打上 `Actor` 标签
（`User` 与 `Agent { client }` 区分）。

## 参照运行

Claude Code + Opus，一遍过，全程无人干预：

| 指标 | 数值 |
| --- | --- |
| `mcp__weftcut__*` 工具调用 | 38 |
| 资源读取（`project://tracks`、`project://current`） | 5 |
| 结构化工具报错（全部自行纠正） | 3 |
| 产出 | 15.000 秒序列，3 段 A roll + 1 段 B roll 点缀 + motif + 3 条字幕 |

覆盖到的接口：`import_media`、`add_video_layer`、`trim_layer`、`update_layer`、
`update_layer_params`、`add_transition`、`list_motifs`、`add_motif`、`set_keyframe`、
`smooth_keyframes`、`get_param_track`、`set_param_track`、`add_effect`、
`update_effect`、`detect_silences`、`apply_subtitles`、`add_marker`、`checkpoint`。

创作层面的选择每次都不一样。作为参照：那次把 aurora 切在
`src_in_us = 3_000_000 → src_out_us = 8_800_000`（把流星包了进来），交叉溶解 800 ms，
划像 700 ms。

## 验收断言表

用 `project://current` 资源把结果读回来（任意 MCP 客户端，或应用的工程面板）。下面每
一行都是断言，不是感受。

| # | 需求 | 对 `project://current` 的断言 | 界面上的对应现象 |
| --- | --- | --- | --- |
| 1 | 三段落、A roll、各约 5 秒、从 0 开始 | `A roll` 上恰好 3 个 `params.kind == "VideoClip"` 的图层；`t_start_us` 从 `0` 递增；最后一个 `t_end_us` ≤ `16_000_000`；相邻段落的重叠量恰好等于转场的 `duration_us` | A roll 上三段相接，总长 ≤ 16 秒 |
| 2 | embers 点缀在 B roll：带缓动淡入淡出 + 轻微模糊 | B roll 上那个素材图层满足 `params.opacity.mode == "Keyframed"`，关键帧 ≥ 3 个，首尾 `value == 0`，两端斜坡的 `interp.kind` 不是 `Linear`；`effects[]` 里有 `kind == "blur"` 且 `params.strength == {"mode":"Static","value":N}` | 不透明度轨道两端是带缓动的关键帧；效果卡片上的强度不是默认值 |
| 3 | 先交叉溶解，再一个有方向的划像 | `transitions[]` 长度为 2：先 `kind.kind == "Crossfade"`，再 `kind.kind == "Wipe"` 且带 `direction` | A roll 的两个剪切点上各有一个转场标记 |
| 4 | 下三分之一字幕条，props 类型正确 | 有一个 `params.kind == "Motif"` 的图层，`motif_id == "lower-third"`，`props` 为 `{title:"Aurora Ridge", subtitle:"Cut by an agent over MCP", accent:"#6696E6"}`；它落在自动创建的 `Overlay` 轨道上 | motif 用强调色渲染出需求里的文案 |
| 5 | 第二段推镜 | 该图层 `params.transform.scale_x.mode == "Keyframed"`，`1 → 1.06`，`scale_y` 同步 | `scale_x`/`scale_y` 关键帧轨道；预览里画面推进 |
| 6 | 三条字幕、分散排布 | 自动创建的 `Captions` 轨道上有 3 个 `params.kind == "Text"` 的图层，`content` 各不相同，时间区间在 15 秒里互不重叠 | 字幕沿时间线分布，而不是全堆在 0 秒 |
| 7 | 素材图层带场景名 | A roll 上那三个素材图层的 `label` 非 null；配对的音频图层保持 `label: null` 属于正常 | 图层名字是场景，不是文件名或 uuid |
| 8 | 标记 + 检查点 | `markers[]` 里有 `{t_us: 0, label: "Agent cut v1", color: {…}}`；`project://history` 里有同名检查点 | 标尺 0 处有标记；历史里有该检查点 |
| — | 静音这道考点 | embers 图层的 `[src_in_us, src_out_us)` 不能落在 `[4_010_667, 7_210_729)` µs 之内 | 点缀段听得见柴火声，没有空音 |

第 2 行里 `effects[].params` 为空是最值得注意的失败形态：服务端接受了 patch 却没有真正
应用。任何对不上的地方都值得带上 agent 的对话记录和应用日志控制台的输出，提到
[UncleChair/WeftCut/issues](https://github.com/UncleChair/WeftCut/issues)。想做左右对照，
首页有那次原始会话的完整回放和全部工具调用轨迹。

## 素材来历

`tools/scenes.html` 把每个场景画成一个纯时间函数 —— `draw(t)`，场景由 URL hash 选择
—— 绘制在 1920&times;1080 的 canvas 上，用的是种子化的 mulberry32 PRNG 和余弦插值的
value noise，所以第 *n* 帧每次栅格化的结果都完全一致。帧在浏览器里抓出，再用 ffmpeg
与合成的环境 pad 一起封装；embers 的垫音里那 3.2 秒空洞是刻意拼进去的。没有采样素材、
没有第三方音频，因此这些素材沿用本仓库的许可协议。

## 许可

MIT，素材同样适用。见 [LICENSE](LICENSE)。
