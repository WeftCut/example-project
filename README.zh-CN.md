# WeftCut 示例项目 —— "Aurora Ridge"

[English](README.md)

这里是 [weftcut.com](https://weftcut.com) 首页那段 agent 会话所用的素材和创意需求。
那个首页宣称：一个无头 agent 通过 MCP 在
[WeftCut](https://github.com/UncleChair/WeftCut) 里剪出了一条 15 秒短片——导入、
排布、切分/裁剪、两个转场、一个下三分之一字幕条、带缓动的关键帧淡入淡出与推镜、
一个模糊效果、静音检测、字幕、标记、检查点。这个仓库就是让你自己去验证这个说法：
同样四段素材，同样的提示词，你自己的机器，你自己的 agent。

```
footage/aurora.mp4        四段演示素材（1920x1080 @ 30fps，各 10 秒，含音频）
footage/ridgeline.mp4
footage/lakeside.mp4
footage/embers.mp4
prompts/aurora-ridge.md         交给 agent 的创意需求（英文版，原样粘贴）
prompts/aurora-ridge.zh-CN.md   同一份需求的简体中文版
weftcut-mcp.example.json  MCP 客户端配置模板（填入端口和 token）
tools/scenes.html         素材的生成源码（见下面"关于素材"）
```

## 关于素材

四段合成素材，刻意做成"需要做剪辑判断"的样子，而不是好看的素材库 B-roll。全部
1920x1080、h264、30fps、精确 10.000 秒、AAC 立体声 48 kHz。

| 素材 | 内容 | 它为什么在这里 |
| --- | --- | --- |
| `aurora.mp4` | 山脊上的极光帷幕、漂移星空、环境 pad 音 | 片内 **6.2s–7.0s** 有一颗流星划过——agent 必须挑一个能抓到它的入出点 |
| `ridgeline.mp4` | 层叠山脊后的日出、薄雾、飞鸟、温暖渐强的 pad 音 | 需要做关键帧推镜的那一段 |
| `lakeside.mp4` | 黄昏镜面湖、满月、水面月光带、芦苇、平静 pad 音 | 收尾段落，通过一个有方向的划像进入 |
| `embers.mp4` | 画外篝火升起的散景火星、柴火噼啪声 | 音频在 **4.01s 到 7.21s（3.20 秒）完全静音**——agent 必须用 `detect_silences` 找到这段空洞，并保留一段不是静音的切片 |

这段空音是真实存在的，开始之前你可以自己确认：

```sh
ffmpeg -hide_banner -i footage/embers.mp4 -af silencedetect=noise=-45dB:d=0.3 -f null -
# → silence_start: 4.010667 / silence_end: 7.210729 | silence_duration: 3.200063
```

每一帧都是确定性的 canvas 绘制：`tools/scenes.html` 把每个场景画成一个时间的纯函数
（`draw(t)`，URL hash 切换场景），帧在浏览器里逐帧渲出，再用 ffmpeg 与合成的
pad 音轨一起封装。没有任何第三方素材，也就没有授权问题——素材随本仓库以 MIT
协议发布，你可以在自己的测试里随意使用。

## 开始之前

1. **跑起来的 WeftCut。** 按
   [`docs/setup.md`](https://github.com/UncleChair/WeftCut/blob/main/docs/setup.md)
   从 `main` 构建（`npm install && npm run bootstrap && npm run dev`）。
2. **一个新建项目。** 新项目会自动带上需求里用到的两条轨道：**A roll** 和
   **B roll**。时间线保持空的——agent 从 0 秒开始。
3. **一个支持 streamable HTTP MCP 的 agent 客户端**：Claude Code、Codex、Cursor、
   Claude Desktop，或者你自己写的客户端。
4. **本仓库已克隆到本地。** 提示词里用绝对路径引用素材。

## 连接你的 agent

WeftCut 在 `http://127.0.0.1:<自动端口>/mcp` 上提供 MCP 服务，用 bearer token 保护。
在应用里打开 **设置 → Agent**：那里会显示 URL 和 token（点击可显示），并且能一键复制
适配 Codex、Claude、Cursor 或通用客户端的配置。你也可以自己填
`weftcut-mcp.example.json`：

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

几个值得知道的点：Claude 系客户端如果 `url` 条目缺少 `"type": "http"` 会直接报错；
Cursor 和通用客户端用 `url` + `headers`，不要 `type`；Codex 要的是
`[mcp_servers.weftcut]` TOML 表，配 `url` + `http_headers`。端口和 token 会持久化在
应用的 user-data 目录里，所以存下来的配置片段重启后依然有效。不要把填好的配置提交
上去——`.gitignore` 已经覆盖了 `weftcut-mcp.json` 和 `.mcp.json`。

## 运行这份需求

打开 `prompts/aurora-ridge.zh-CN.md`（或英文版 `prompts/aurora-ridge.md`），把所有
`<REPO>` 替换成你克隆目录的绝对路径，然后把分割线以下的正文交给你的 agent。接着盯着
编辑器看——每一次调用都会实时落在时间线上。

weftcut.com 上那段录制用的是无头 Claude Code，你可以这样复现：

```sh
claude -p "$(cat prompts/aurora-ridge.md)" \
  --mcp-config weftcut-mcp.json --strict-mcp-config \
  --allowedTools "mcp__weftcut" \
  --model opus --max-turns 80
```

`--strict-mcp-config` 会把你其他的 MCP 服务器排除在这次运行之外，`--allowedTools`
过滤则把 agent 限制在编辑器内部——没有 shell，不能改文件，只有那四十来个 `weftcut`
工具。

## 一次成功的运行大概是什么样

我们的参照运行（Claude Code + Opus，一遍过，全程无人干预）：**38 次 `weftcut` 工具
调用加 5 次资源读取，其间 3 次报错都由它自己纠正过来**，产出一条约 15 秒的成片。
你的运行量级应该差不多；而具体的创作选择——流星落在哪里、交叉溶解多长——每次都会
不一样。这份需求会用到的工具：

`import_media`、`add_video_layer`、`trim_layer`、`update_layer`、
`update_layer_params`、`add_transition`、`list_motifs`、`add_motif`、
`set_keyframe`、`smooth_keyframes`、`get_param_track`、`set_param_track`、
`add_effect`、`update_effect`、`detect_silences`、`apply_subtitles`、`add_marker`、
`checkpoint`，以及 `project://tracks` 和 `project://current` 两个资源。

## 验收结果

需求里的每一条都对应着你能在界面上看见的东西。下面这张表就是"宣称 vs 实现"的核对清单：

| # | 需求 | 在应用里怎么看 |
| --- | --- | --- |
| 1 | 三段各约 5 秒，从 0 秒起首尾相接 | A roll 上依次是 aurora → ridgeline → lakeside，中间没有空隙；总长 ≤ 16 秒 |
| 2 | embers 在 B roll，带缓动的不透明度淡入淡出，轻微模糊 | B roll 的切片压在前半段；不透明度轨道两端是带缓动的关键帧；该图层的效果链里有一个 `strength` 非默认值的 blur |
| 3 | 先交叉溶解，再一个有方向的划像 | A roll 的两个剪切点上有转场标记——先 `Crossfade`，再带方向的 `Wipe` |
| 4 | 下三分之一字幕条，props 正确 | motif 渲染出 "Aurora Ridge" / "Cut by an agent over MCP"，颜色是 `#6696E6` |
| 5 | 第二段推镜 | `scale_x`/`scale_y` 关键帧轨道在该段内从 1 走到 1.06；预览里画面缓慢推进 |
| 6 | 三条字幕 | 字幕分散在整条片子里，而不是全堆在 0 秒 |
| 7 | 场景命名 | 图层名字是 "Night sky" / "First light" / "Still water" / "Embers"，不是文件名或 uuid |
| 8 | 标记 + 检查点 | 0 秒处有一个名为 "Agent cut v1" 的标记；历史检查点列表里有同名的检查点 |
| — | 静音这道坎 | 播放 embers 那段切片：必须听得见柴火声，也就是 agent 避开了 4.01s–7.21s |

按下播放。如果时间线读起来就是一条 15 秒的短片，并且清单都对得上，那这个宣称在你的
机器上也成立。

有对不上的地方？那才是有价值的结果——带上你 agent 的对话记录和应用日志面板的输出，
去产品仓库提 issue：
[UncleChair/WeftCut/issues](https://github.com/UncleChair/WeftCut/issues)。想和我们的
结果对照，首页有那次原始会话的完整回放，旁边还有全部工具调用的记录。

## 许可

MIT，素材同样适用。见 [LICENSE](LICENSE)。
