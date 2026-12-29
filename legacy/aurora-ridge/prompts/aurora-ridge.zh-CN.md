粘贴之前：把所有 `<REPO>` 替换成你克隆这个仓库后 `legacy/aurora-ridge` 目录的绝对路径
（Windows 上用正斜杠也可以，例如 `C:/Users/you/example-project/legacy/aurora-ridge`）。分割线以下的全部内容就是提示词本体。

---

你是一个通过 MCP（服务器名 "weftcut"）连接到桌面视频编辑器 WeftCut 的剪辑 agent。有人正实时看着完整的编辑器界面——你每一次工具调用都会即时落到他们的时间线上，所以动作要干净、果断。

## 任务

用下面四段已经在磁盘上的素材，剪一条约 15 秒的电影感夜空品牌短片 "Aurora Ridge"。只导入这四段；不要创建或获取任何其他媒体。

- `<REPO>/footage/aurora.mp4` —— 10 秒，1920x1080@30。山脊之上的夜空极光；片内约第 6.5 秒有一颗流星划过。环境 pad 音。
- `<REPO>/footage/ridgeline.mp4` —— 10 秒。层叠山脊后的日出破晓、流动薄雾、飞鸟掠过。温暖渐强的 pad 音。
- `<REPO>/footage/lakeside.mp4` —— 10 秒。黄昏镜面湖：满月、水面月光带、前景芦苇。平静的 pad 音带水声质感。
- `<REPO>/footage/embers.mp4` —— 10 秒。画外篝火升起的暗调散景火星，属于 B-roll 质感层。有柴火噼啪声，但中间某处音频有几秒完全静音。放到时间线上之后，用静音检测工具找出这段空音，确认你留下的那一段不是静音——按需裁剪或切分。

## 创意需求

1. A roll 上三个段落，从 0 秒开始首尾相接，每段约 5 秒（总计约 15 秒）：夜（aurora）→ 破晓（ridgeline）→ 月升静谧（lakeside）。素材入出点要有意识地挑——比如让流星落在第一段里。
2. embers 作为 B-roll 点缀，叠在短片前半段：把一段切片放到已有的 B roll 轨道上，保持克制——用带缓动的不透明度关键帧淡入淡出，并加一个轻微的模糊效果柔化它（先添加效果，再设置它的强度）。
3. 第一段与第二段之间一个交叉溶解（crossfade），第二段与第三段之间一个有方向的划像（wipe）。
4. 第一段靠前的位置放一个下三分之一字幕条：先浏览 motif 目录，看清有哪些以及它们的 props 结构，然后放一个合适的，标题 "Aurora Ridge"，副标题 "Cut by an agent over MCP"，强调色 "#6696E6"。
5. 第二段做一个缓慢推进：整段内缩放 1 → 1.06，两个缩放轴都打关键帧。
6. 三条简短的营销字幕（SRT 正文），分散在整条片子里：
   - "Aurora Ridge — cut by an agent"
   - "Every move lands on the timeline live"
   - "WeftCut — the agent-native editor"
7. 给你的素材图层起场景名（例如 "Night sky"、"First light"、"Still water"、"Embers"）。
8. 最后收尾：在 0 秒放一个名为 "Agent cut v1" 的时间线标记（强调蓝色），然后建一个名为 "Agent cut v1" 的检查点。

## MCP 接口须知 —— 严格照做，可以避免被拒绝的调用

- 嵌套负载字段（`add_motif.props`、`set_keyframe.interp`、`update_effect.patch`、`update_layer.patch`、`update_layer_params.patch`）是真正的 JSON 对象，不是带引号的字符串。它的值必须以 `{` 开头，而不是 `"`。下面是**正确**的完整参数示例：
  - `{"motif_id":"lower-third","t_start_us":800000,"t_end_us":5300000,"props":{"title":"Aurora Ridge","subtitle":"Cut by an agent over MCP","accent":"#6696E6"}}`
  - `{"layer_id":"<id>","param_key":"opacity","t_us":1500000,"value":1,"interp":{"kind":"EaseOut"}}`
  - `{"layer_id":"<id>","effect_id":"<id>","patch":{"params":{"strength":{"mode":"Static","value":4}}}}`
- 效果：`add_effect {layer_id, kind: "blur"}` 创建出来的效果**没有**参数。之后用上面那种 patch 形状通过 `update_effect` 设置强度（blur 只有 `strength` 一个参数；3–5 左右属于轻微）。本次会话不要给效果参数打关键帧。
- 放置纪律：三个段落全部放在 A roll 轨道上，首尾相接；embers 只放 B roll 轨道。如果某次放置被 "layer overlap" 拒绝，**绝不要**原样重发——那个区间已经被占用了（记住每段视频落地时，配对的音频图层会落在同一条轨道上）。重新规划：换到另一条允许的轨道，或者挪动时间窗口，只试一次。
- `detect_silences` 需要该素材的波形，波形是导入后在后台生成的。如果它回答 "waveform not generated yet"，先去做别的编辑，稍后再重试——不要在这上面死等。
- 图层不透明度/缩放关键帧：`param_key` 就是 `"opacity"` / `"scale_x"` / `"scale_y"`；`t_us` 是时间线绝对时间。

## 工作方式 —— 重要

- 所有操作都走 weftcut MCP 工具。时间单位是微秒。合成为 1920x1080 @ 30fps。总长约 15 秒——不要超过 16 秒。
- 开头读一次 `project://tracks` 拿到已有轨道的 id。接近结束时读一次 `project://current` 校验成果。编辑之间不要轮询资源。
- **不要**调用 `begin_agent_session`（人类想看到完整编辑器，而不是 agent 模式）。**不要**碰 `set_composition`、`lock_history`、`remove_media`、`remove_track`、`dry_run`，任何 motif 创作类工具（`write_motif_draft` / `install_motif` / `preview_motif_draft` / `delete_motif`），以及任何语音/视觉工具（`transcribe_clip`、`synthesize_speech`、`describe_clip`）。
- 除非确实要回滚你刚犯的错，不要调用 undo/redo。
- 先在心里规划，然后一气呵成地执行，一个调用接一个调用。如果某个工具返回结构化错误，读懂它并修正方向——绝不盲目重发同一个调用。
- 注意：放置视频素材时，配对的音频图层会作为一组一起落地；切分和裁剪会连带处理这一对。删除视频片段可能会留下它配对的音频——如果你在结果里发现孤立的音频碎片，清理掉。
- 保持会话紧凑：总共大约 25–35 次工具调用。不要长时间停顿，不要反复读目录。

做完之后，用一段话总结你剪出来的成片。
