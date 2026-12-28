# Changelog

## 0.1.109 — 2026-12-27

### 适配：DSH 0.4.0-rc.1（0.4 首个 RC）——插件客户代码无需改动，放开门禁并登记已验证宿主

DSH **0.4.0-rc.1**（2026-12-26 发布，GitHub `dsh-v0.4.0-rc.1`，npm `next`）是 0.4 系列首个 RC，release notes 列出若干迁移类变更：Cordis 服务键分隔符 `.`→`:`（历史写法仍兼容）、`ctx.on()`/`ctx.once()` 仅接受 EventOptions 对象、PTC 统一 `scoped-repl`、工具注册表与 Agent/Session fork 接口重构、上下文压缩策略调整、移除 workflow/Ralph 工具等。0.1.108 的 `engines.dsh` 止于 `<0.4.0-0`，被 semver 门拒绝（BLOCK）。

逐项核对本插件的宿主接触面后确认**不需要客户代码迁移**：

- 宿主半边 `src/host/index.ts` 的 `apply()` 是空操作（无服务、无端口、无文件系统）。
- 客户端只用客户端根上下文的**属性**服务（`locale`、`shortcuts`、`slots`、`sessions`、`workspaces`、`layout`、`uiWorkspace`、`conversation`），不拼带 `.` 的 Cordis 服务键、不调用 `ctx.on()`/`ctx.once()`、不 emit 事件、不注册工具、不调用 Agent/Session fork。
- 活的宿主 API 在 0.4.0-rc.1 上逐个实测（见下）：`slots.inject/register`、`locale.bind/register`、`shortcuts.register`（web 无默认键）、`sessions.retain(id, {facets:{conversation:true}})`、`sessions.list/scope/search`、`conversation.content` factory（`variant:'embedded'` + 本地 `views` 槽）、`SessionProvider`、`layout.panelInfo/selectPanel`、`uiWorkspace.openSession`、`workspaces.list`、`conversation.input.for(ref).focus()`。

**改动**：

- `package.json` `engines.dsh` 追加一段 `|| >=0.4.0-rc.1 <0.5.0-0`（旧六段不变；`>=0.4.0-rc.1` 按 node-semver 预发布规则点名 0.4.0 元组，覆盖 rc.1、rc.N 与 0.4.0 正式版；仍拒绝 `0.4.0-alpha.*` 与 `>=0.5.0`）。`scripts/check.mjs` 的语义断言同步：接受 `0.4.0-rc.1`/`0.4.0`，拒绝 `0.4.0-alpha.1`/`0.5.0`，并要求列出 `<0.5.0-0`；`docs/DESIGN.md`、`docs/RELEASE_ACCEPTANCE.md`、README 系列同步引用新范围。
- `src/client/chrome.ts` `mvHostVerified`：把 **`0.4.0-rc.1`** 加入已验证宿主（`0.4.0-rc.1` 精确匹配；`0.4.0-rc.2`、`0.4.0`、`0.5.0` 等仍显示「尚未验证」直到另行验证）。`test/boot.test.mjs` tooltip 回归：已验证列表加 `0.4.0-rc.1`，未验证示例改为 `0.4.0-alpha.1`/`0.4.0-rc.2`/`0.4.0`/`0.5.0`。
- `src/client/i18n.ts` `MV_PLUGIN_VERSION` 与 `package.json` → `0.1.109`，重建 `client.js`；`docs/VERIFY-BY-HAND.md` 版本引用与 §1.18；README/README.zh 支持段补 0.4.0-rc.1 验证。**没有**修改任何布局/渲染逻辑（0.1.108 的手机上下双屏修复原样带入）。

**验证（真宿主 DSH 0.4.0-rc.1 · valentines 持久测试台 `mv109r4`，按用户 2026-12-17 流程「安装插件 → 升级 DSH → 插件自检 → 全量测试」）**：

- **升级**：valentines 安装包 `deepseek-harness-0.4.0-rc.1-win-x64.exe`（313,304,568 B，sha512 `eswAw7EoxHDXS002MVh/NzZAjfIYPGiaDCxJ3ElzQepsGsalbQHPbVnB/dsrl9Q9tGTtXZGaHKFR2yR52FpKVQ==` 与官方 feed nightly.yml/stable.yml 逐字一致、Authenticode Valid），`/S` 静默升级后 exe FileVersion/runtime CLI `dsh.cmd --version`/卸载注册表 = **0.4.0-rc.1**（app.asar 248,395,180 B）；`bench.ps1 upgrade` 刷新模板 manifest 为 0.4.0-rc.1。
- **先装插件后升宿主**：0.1.109 的 tgz 在 valentines 仍为 0.3.0-rc.5 时 `bench.ps1 new mv109r4 -Plugins file:…0.1.109-dev1.tgz` 安装成功（installed 0.1.109）；随后升级 DSH 到 0.4.0-rc.1 再 `bench.ps1 start mv109r4 -Edge`（host 38724 / port 43500 / headless Edge CDP 9350，1416×808）；host err log 仅 `[llm-deepseek-account] model listing … loaded 2 model(s)`（无加载错误、无 pending bundle）。
- **boot / 装载**：`__DSH_BOOT__.release = {version:"0.4.0-rc.1", commit:"ffc697b"}`、`boot.rev = 89dd88cb6d15`（100 entries）、`dsh-multiview` entry rev `9091ca4717db`、页面内只读 fetch served `client.js` → **200** / 137,957 字符含 `MV_PLUGIN_VERSION = '0.1.109'`/新 engines 注释/`0.4.0-rc.1`；`__mvDebug.version = "0.1.109"`（32 个调试口齐全）；侧栏「分屏」入口在（aria-label `分屏`，rect [11,190,258,32]）。tooltip `.mv-bar-title[title]` = **`分屏 · 0.1.109`**（无「尚未验证」）。
- **真实会话**：桌面宽度下真点「新建会话」发两条消息（「回复：OK」→ 模型答「好的，请问有什么可以帮你？」；「只回复 OK 两个字符，不要任何解释。」→ 答 `OK`），均为真实模型回复，两条会话「确认回复 OK」「只回复 OK 的指令」。
- **分屏本体（与 rc.5 逐项同结果）**：真点侧栏「分屏」→ `mvRoots=1`、2 格（p1 绑当前会话「只回复 OK 的指令」`phase=active` 151 字 / flow 5 / nodeSlots 7；p2 picker）；真点 p2 picker「确认回复 OK」→ p2 `phase=active` 148 字 / flow 5 / nodeSlots 8；两格各自渲染自己的对话（含 0.4 新统计行与「已完成，用时 1秒」）。**picker 搜索**：真点 p2「换一个对话」→ 在 `.mv-picker-search` 输入 `OK` → 2 个会话均列出，`Escape` 取消后 p2 仍绑原会话、两格正文保留。**拖拽**：真拖竖向分割线 848→905 → `aria-valuenow 50→55`、ratio `0.550176`、p1 宽 624 / p2 宽 511。**方向**：真点「上下排布」→ `dir=col`、ratio 保持 0.550176、`seeded=true`，p1 [280,37,1136,424] 上 / p2 [280,462,1136,346] 下、横向 val 55。**格数**：`3` → col ratio 0.55 p1 大 [280,37,1136,424] + p2 [280,462,568,347] + p3 picker [849,462,568,347]；`4` → col 2×2 各 568×385（p1/p2 active，p3/p4 picker，3 条分割线 val 50）；`2` → 仍 col 上下各 1136×385。**最大化/还原**：4 格时点 p1 最大化 → 1 格 [280,37,1136,771]、无分割线；还原 → 回 4 格 col。**持久化**：`localStorage['dsh.multiview.v1']` 802 B（version 3, dir col）→ `Page.reload` 后水合 preset 2/col/seeded true/views 1；再真点侧栏「分屏」→ 两格恢复 active（151/148 字、flow 5/5）。
- **格内交互（0.4 对话层）**：在 p2 的格内 composer 真实输入「在第二格回复 OK」并点格内发送 → p2 正文从 148 字/flow 5 增长到 2274 字 / flow 9 / nodeSlots 23，「深度求索中，用时 46秒」「2 轮 7 步」流式更新，p1 保持 151 字不变（说明嵌套的 `conversation.content` factory 与格内流式在 0.4.0-rc.1 正常；本轮提示词让模型进入长思考，45s 脚本窗口内未收尾——属模型行为，非插件；reload 后该会话 `running:false`）。`__mvDebug.focusComposer(已绑定会话id)` 返回 true 且 `document.activeElement` 为可编辑 composer（`conversation.input.for(ref).focus()` 仍可用）。
- **手机视口（0.4.0-rc.1 上回归 0.1.108 的修复；388×837 CSS px @ DPR 3.25 + mobile/touch + Android UA + 浅色）**：清 `dsh.multiview.v1` 后 reload（boot rev `041b5e464b07`、entry rev `9091ca4717db`、release `0.4.0-rc.1/ffc697b`）→ 真点「打开侧边栏」→「分屏」→ **`dir=col, seeded=false, preset=2, panes=2`**：p1 [0,105,388,366] active（「只回复 OK 的指令」133 字 / flow 5 / nodes 7）、p2 picker [0,472,388,366]；顶栏单行高 57（32×32 触点，最右 380<388）。p2 picker 真点「确认回复 OK」→ 两格 active（p1 133 字、p2 257 字 / flow 10 / nodes 27）。CDP `Input.dispatchTouchEvent` 从分割线拖 80px → ratio 0.5→0.6107、val 61、p1 [0,105,388,446]/p2 [0,552,388,285]。真点「左右排布」→ `dir=row` 折 1 格（388×706 active）+ 2 个切换器 chip 在独立第二行 [10,92,118,32]/[132,92,99,32]（bar 83，不重叠）；点「上下排布」→ 回 col 2 格（388×366 each active）。点 `3` → p1 [0,105,388,402] + p2 [0,508,194,329] + p3 picker [195,508,194,329]，分割线 val 55/50；点 `4` → 2×2 各 194×366（p1/p2 active，p3/p4 picker）；点回 `2` → col 两格（p1 picker、p2 active）。全程 `(max-width:520px)`、`(pointer:coarse)` 命中。
- **console**：每次驱动连接 `Runtime.enable` 回放 + 实时：**console errors/warnings 0、exception 0**（含 reload 后）；Log 域仅 1 条 404 `…/dsh-market/api/v1/capabilities`（验证实例未装 dshmarket，与 dsh-multiview 无关）。
- **单测/自检**：`npm test` **121/121 通过**（含更新后的 tooltip 列表与 engines 语义断言）；`scripts/check.mjs` exit 0（`client.js 138962 bytes, manifest, patch and copy verified`）。`engines` 新范围经 check 内 semver 断言：`0.4.0-rc.1`/`0.4.0` 接受，`0.4.0-alpha.1`/`0.5.0` 拒绝，`0.3.0-rc.5` 等旧版本仍接受。

**未覆盖**：`ask_user_question` 与审批拒绝在 0.4.0-rc.1 上未重跑（对话层在 rc.1–rc.4 验过，本次验证了嵌入渲染/流式/composer）；`Mod+Alt+L` 等桌面快捷键与 0.4 的无变化关系未在真桌面壳上重按（web 测试台不注册桌面默认键；单测覆盖注册）。`engines.dsh` 未放宽到 `0.4.0-alpha.*`（非官方 feed 轨道，不跟踪）。

**2026-12-28 真机四步复测 · TokenWorks 0.3.4（词元工坊桌面端，内嵌 DSH 0.3.0-rc.5）——通过，无需新版本**

- 0.1.109 已在 `ustc-wjh` 真实 TokenWorks（当时 0.3.3 / DSH `0.3.0-rc.3`）的 `desktop` profile 装入；2026-12-28 TokenWorks 原地升级到 **0.3.4**（stable manifest `version 0.3.4`、`publishedAt 2026-12-27T10:50:06Z`、artifact `TokenWorks-0.3.4-win-x64.exe` 652,756,776 B sha256 `c9c3bd1b77a26eab03809d2270456d784f8b94ce824735c766244d3acf27ea71`；exe FileVersion `0.3.4.1210`；`resources/runtime/primary-runtime/runtime.json` `desktopVersion=0.3.0-rc.5`、node 24.24.0、pnpm 11.29.1、Electron 44.11.5；`app.asar` 358,939,255 B）。升级及备份由 agent-0012 执行并记于其 LOG；安装器在 13:39–13:42 完成，agent-0018 的验证对象是该次升级后的真实 app（只连 CDP，未重启 app、未改 profile/凭据）。
- **启动自检**：CDP UA `词元工坊/0.3.4 … Chrome/152.0.7977.169 Electron/44.11.5`，页面 `dsh-app://app/`；`__DSH_BOOT__.release = {version:"0.3.0-rc.5", commit:"42235f1"}`、`boot.rev = 6b14518e5d6e`、118 entries；`dsh-multiview` entry rev `7a27689dae8f`，页面内 fetch served `client.js` → **200** / 137,957 字符，含 `0.1.109`、`0.4.0-rc.1` engines 标记与 `.mv-bar:has(.mv-bar-view)`；侧栏「分屏」入口在 [11,318,258,32]（`dsh-multiview 0.1.109` 磁盘 client.js 138,962 B sha256 `5804305b…`）。
- **真机桌面（1280×820，真实 CDP 鼠标/键盘输入；`__mvDebug` 仅在 `127.0.0.1`/`localhost` 安装，故全部用 DOM/`localStorage` 断言）**：新建会话后点侧栏「分屏」→ `mv-bar-title[title] = 分屏 · 0.1.109`、顶栏 [280,40,1000,37] 按钮 2/3/4、左右*/上下、视图、更新齐全；两格 [280,77,500,743] / [781,77,500,743]，竖向分割线 val 50。p2 picker 真点既有旧测试会话「只回复 OK 的请求」→ p2 `phase=active`、flow 22、nodes 30（历史由 103 字水合到 711 字）。在 p1（新会话）格内 composer 真输入「只回复 OK 两个字符，不要任何解释。」并点格内发送 → **真实模型在格内回复 `OK`：t=5s 完成，p1 167 字（聚焦态 174 字）、flow 5、nodes 8、`已完成，用时 5 秒`、用量 23.9K tok**，p1 自动标题「回复 OK 两个字符」；该提问只出现在 p1，p2 仍是其原会话内容（p2 字数增长是绑定旧会话的历史水合，非 p1 写入）。**拖分隔线** 真拖 x=780→860（+80px）→ ratio 0.5→**0.581**、`aria-valuenow` 50→58、p1 [280,77,580,743] / p2 [861,77,419,743]。**方向**：点「上下排布」→ `dir=col`、ratio 保持 0.581、p1 [280,77,1000,431] 上 / p2 [280,509,1000,311] 下、横向 val 58；点「左右排布」→ `dir=row` val 58 恢复。**格数**（左右排布）：`3 格` → ratio 0.55，p1 左大 [280,77,549,743] active、p2 右上 [830,77,450,371] active、p3 右下 picker [830,449,450,371]，分割线 val 55/50；`4 格` → ratio 0.5，p1 [280,77,500,371]、p2 [280,449,500,371] active，p3 [781,77,500,371]、p4 [781,449,500,371] picker，3 条分割线 val 50；`2 格` → 回两格 active、val 50。**最大化/还原**：p1「最大化」→ 1 格 [280,77,1000,743]、无分割线、顶栏出现「还原」；「还原」→ 回两格（p1 167 字 / p2 711 字均 active、val 50）。**持久化**：`localStorage['dsh.multiview.v1']` 805 B → `Page.reload` 后 `mvRoots=0`、再真点侧栏「分屏」→ 两格与比例恢复（p1 167 字 flow 5 nodes 8；p2 711 字 flow 22 nodes 30；row val 50；tooltip 仍 `分屏 · 0.1.109`）。**手机视口回归**（同 app 内 `Emulation.setDeviceMetricsOverride` 388×837、DPR 3.25、mobile+touch）：当前 row 态 → 折 1 格 p2 [0,123,388,714] + 2 个切换器；真点「上下排布」→ col 两格 [0,97,388,370] / [0,468,388,370] 均 active（120/625 字）、val 50、顶栏 [0,40,388,57] 单行；真点「左右排布」→ 折 1 格 + 切换器独立第二行 [10,84,118,32] / [132,84,118,32]*（bar 83、不重叠）；清除仿真后回 1280×820 col 两格。**console**：全过程 console errors/warnings **0**、exception **0**；Log 域仅 1 条 `Failed to load resource: 404 … dsh-app://app/dsh-market/api/v1/capabilities`（TokenWorks 未装该插件市场，与分屏无关）；app 宿主启动日志仅既有的豁免项 `image-gen (@local/dsh-image-gen) $.baseURL missing required value` 警告，无 dsh-multiview 错误。
- **清理/恢复**：测试前读取并在结束时恢复 `localStorage['dsh.multiview.v1']` 原值（500 B、version 3、dir row）→ 最终 reload 后 `mvRoots=0`、`bar=null`、存储 500 B；真点新建的测试会话「回复 OK 两个字符」经其会话菜单 →「删除会话」→ 确认框（明确写永久删除该会话）→ 确认删除；删除后侧栏只剩原有「只回复 OK 的请求」「测试面板位置验证」两个会话，原有数据未动；未改 profile、未复制/读取凭据或 TokenWorks `data` 目录。测试后 app 仍由其它 owner 使用，agent-0018 已关闭自己的隧道并退出。
- **未覆盖**：TokenWorks 0.3.4 上未重跑 `ask_user_question`/审批拒绝（对话层证据为 valentines rc.1–rc.4；本轮在真机验证了嵌入渲染、格内真实模型流式与 composer）；未在真机按桌面快捷键 `Mod+Alt+L`；TokenWorks 0.3.4 为 rc.5 内核，基于 0.4 的 TokenWorks 尚未发布。本轮仅文档更新（README/README.zh 支持矩阵、本 CHANGELOG 补记、VERIFY-BY-HAND §1.19），无代码/依赖/engines 改动，不发新版本。顺带修正 0.1.109 条末尾误重复的一行 `## 0.1.108 — 2026-12-26` 标题。

## 0.1.108 — 2026-12-26

### 修复：手机网页端（AI-HUB 网页模式）看不到上下双屏

**现象**（用户 2026-12-26，AI-HUB 的「网页对话」完整网页模式，ALN-AL00）：手机网页里已经选了「上下排布」打开分屏，顶栏却挤成一行——按钮后面挤着两个被截断的格切换器；正文只显示一个会话，另一个会话看不到。

**根因**：`mvStageNarrow` 对上下排布（col）仍要求舞台宽 ≥ 520px 才显示两格；手机网页视口约 **388 CSS px**（1260 物理 px ÷ 3.25），于是上下布局总被折成「单格 + 顶栏切换器」。上下布局并不分割宽度，520px 是从「单格宽度下限」沿用的门槛；388px 的上下两格每格仍是整屏宽（≈388×366，DSH 的移动宽度原生 chat 正常渲染），本来就可以显示。顶栏挤在一起是折叠后切换器被塞进同一行的连带现象。

**修复**：

- `mvStageNarrow`：上下排布的宽度下限 520 → **320px**（`MV_STACK_MIN_WIDTH`）；左右仍是 900px（`MV_ROW_MIN_WIDTH`）；高度仍 520px（`MV_SPLIT_MIN_HEIGHT`）。新 profile 的竖屏舞台首开本来就默认 `col`；现在首开就直接显示上下两格。320–519px 宽（360–430 手机）都显示上下两格；<320 宽或 <520 高（如键盘弹出）仍折回单格 + 切换器。
- 手机宽度（`@media (max-width: 520px)`，`chrome.ts`，纯 CSS）：顶栏允许换行，折叠时把切换器放到独立的第二行（非折叠时 `.mv-strip:empty` 不占位）；视图名改为 `flex:1 1 0` 吃掉剩余宽度并省略（`:has(.mv-bar-view)` 时隐藏 spacer），不再把按钮挤到下一行；按钮/格头图标从 24px 放大到 32/30px；视图弹层改右对齐、不超出视口。`@media (pointer: coarse)`：分割线命中区 ±4px → ±12px，`.mv-divider{touch-action:none}`（手指可拖动分隔线）。桌面宽度与鼠标环境不受这些媒体查询影响。
- 3/4 格「尽力而为」：手机宽度下仍按布局树渲染——3 格 = 上 1 大 + 下 2、4 格 = 2×2；388px 屏上每格约 194px 宽，能渲染、能操作但很挤，不推荐；手机优先用上下 2 格。

**验证（真宿主 DSH 0.3.0-rc.5 web host · valentines 测试台独立实例 `mv108r5` · headless Edge 159；手机视口 388×837 CSS px @ DPR 3.25 + coarse/no-hover + Android UA + 浅色主题；两个真实会话都有真实模型回复）**：

- **修复前**（`mv107r5` 的 0.1.107，`dir=col`、388×837）：`panes=1`（仅聚焦格 388×752）+ 2 个切换器 chip；顶栏 `barScroll 388/388`，两个 56px chip 挤在 362–378px 处文字被截——与用户手机截图一致。真机（AI-HUB「网页对话」，ALN-AL00，1260×2720 物理 px / 520 dpi）同样只显示一个会话、顶栏拥挤。
- **新 profile 首开**（清 `dsh.multiview.v1` 后在 388×837 重新加载）：`__mvDebug.version=0.1.108`、served `client.js` 200 / 137,887 字符；真实点击侧栏「分屏」→ `dir=col`（`seeded=false`，竖于宽的舞台自动默认上下）、`preset=2`、**`panes=2`**：p1 `[0,105,388,366]`（绑当前会话「OK 确认」121 字 / flow 5 / nodes 7 / active）+ p2 `[0,472,388,366]`（picker 2 项）；横向分割线 `[0,471,388,1]` val=50；顶栏一行高 57：标题 + 2/3/4 + 两个方向 chip + 视图 + 更新（32×32 触点，最右 380 < 388）。
- **两格真实会话**：在 p2 picker 里真实点击「回复 OK 测试」→ `views=1`（顶栏出现视图名，flex 自动缩到 80px，不挤掉按钮）；两格均 `phase=active`：p1「OK 确认」121 字 / flow 5 / nodes 7，p2「回复 OK 测试」136 字 / flow 5；两格都是真实模型完成回合（「已完成，用时 1 秒」+ 回复 OK，15.2K tok）。`Page.reload` 后重开「分屏」→ 两格与绑定均从 localStorage 恢复（p1/p2 均 active、正文仍在）。
- **触摸拖动**：CDP `Input.dispatchTouchEvent`（touchStart → 12 步 touchMove → touchEnd）从横向分割线中心 (194,472) 向下拖 90px → `ratio 0.5 → 0.6243`、`aria-valuenow 50 → 62`、p1 `[0,105,388,456]` / p2 `[0,562,388,275]`（`touch-action:none` + coarse 命中区 ±12px 生效）；随后恢复 0.5。
- **方向切换与折叠**：真实点击「左右排布」→ `dir=row` 折成 1 格（388×706、active 正文）+ 2 个切换器 chip 在**独立第二行**（`OK 确认`@[10,92,63,32]、`回复 OK 测试`@[77,92,92,32]，不重叠；`mv-bar` 高 83）；点「上下排布」→ 回 `dir=col` 2 格（各 388×366、active）。宽度 **360×780** 与 **320×789** 时 `dir=col` 仍是 2 格、顶栏仍单行 57（视图名分别缩到 52 / 12px）；**319×789** 与 **388×519**（高 <520）折回单格 + 第二行切换器（bar 83）。截图：`E:\__VIVE__\Documents\deepseek-harness\plugin-developer\.tmp\mobile\acc108\`（a4-01-col-388-viewname.png、a4-02-col-360.png、a4-03-col-320.png、a4-04-col-319-fold.png、a5-02-row-narrow-388.png 等）。
- **3/4 格尽力而为**（388×837，`dir=col`）：点 `3` → p1 `[0,105,388,402]`（active）+ p2 `[0,508,194,329]`（active）+ p3 `[195,508,194,329]`（picker）；点 `4` → 2×2 四格各 194×366（p1 101 字 / flow 5、p2 116 字 / flow 5 均 active，p3/p4 picker）；分割线 val 55/50 与方向正确，console 0 错。每格仅约 194px 宽，原生 chat 明显拥挤但能渲染、能操作——手机上建议只用上下 2 格。
- **console**：每次驱动连接 `Runtime.enable` 回放 + 实时：exception 0、error/warning 0（含 reload 后）。`engines.dsh` 不变（rc.5 已验证）。
- **桌面回归**（同实例、1416×808）：0.1.108 首开 `dir=row`、2 格、绑定后 3/4/2 格 rect 与 0.1.107 相同（3 格 p1 [280,37,624,771] + p2/p3 [905,37,511,385] 等）、console 0 错——手机媒体查询不影响桌面。
- **单测**：`npm test` **121/121 通过**（model：`388/789`、`360/780`、`320/789` col 不折，`319/900` col 折，`388/789` row 折，`388/519` col 折；interaction：388×789 col 下 2 个 pane 均渲染，319×900 才折回 1 个）。`scripts/check.mjs` exit 0。

## 0.1.107 — 2026-12-24

### 修复：DSH 0.3.0-rc.5 上顶栏提示仍写「尚未验证」

`mvHostVerified` 的 0.3 线清单停在 `0.3.0-rc.1`–`0.3.0-rc.4`，所以在 DSH **0.3.0-rc.5** 上悬停顶栏会多出一段「DSH 0.3.0-rc.5 尚未验证」。DSH 0.3.0-rc.5（2026-12-23 发布，GitHub `dsh-v0.3.0-rc.5`）相对 rc.4 只有两处体验改动：pwsh 工具支持省略 `description`、前台命令超时转后台的状态显示，**无破坏性 API 变更**。本版把 `0.3.0-rc.5` 加入已验证宿主清单；`engines.dsh` 不变（`>=0.3.0-rc.1 <0.4.0-0` 已覆盖 rc.5，无需改动）。`test/boot.test.mjs` 的已验证列表加入 `0.3.0-rc.5`，未验证示例改为 `0.3.0-rc.6`。

### 验证：DSH 0.3.0-rc.5（真机 · valentines 测试台 `mv106r5`）

在 `valentines`（100.72.133.88，DSH Desktop/运行时 0.3.0-rc.5）的持久测试台上新建隔离实例 `mv106r5`：`bench.ps1 new mv106r5 -Plugins file:C:/Users/king_/dsh-ops/packs/rc5/dsh-multiview-0.1.106.tgz`（用 **0.1.106 的已发布包**做兼容性验证；该 tgz 286,674 B，sha512 `Q4aQn7Jq…`、shasum `2773640204…` 与 npm `dsh-multiview@0.1.106` 的 integrity/shasum 一致），`bench.ps1 start mv106r5 -Edge`（host 43500 + headless Edge CDP 9350，1416×808）：

- **boot**：`__DSH_BOOT__.release = {version:"0.3.0-rc.5", commit:"2166715"}`，`boot.rev = dc27412611a9`（98 entries）；`dsh-multiview` entry rev `f7c7c33803ec`；页面内只读 fetch served `client.js` → **200**、135,686 字符，含 `MV_PLUGIN_VERSION = '0.1.106'`、`code: 'KeyL'`、`multiview.pane.orient`、`data-orient`、`mvTranspose`、`facets`；`__mvDebug.version = "0.1.106"`；侧栏「分屏」入口在（aria-label `分屏`）。
- **绑定与渲染**：真实鼠标点侧栏「分屏」→ `mvRoots=1`、2 格（p1 绑当前会话「回复：OK」，p2 picker 列出 2 个会话）；在 picker 里真实点「只回复 OK 两个字符…」→ 两格都绑定且 `phase=active`：p1 文本 87 字 / flow 4 / nodeSlots 6，p2 285 字 / flow 6 / nodeSlots 8。
- **拖拽**：真实拖动竖向分割线 848→905 → `aria-valuenow 50→55`、ratio `0.550176`、p1 宽 624 / p2 宽 511。
- **方向与格数**：真实点「上下排布」→ `dir=col`、ratio 保持 `0.550176`、`seeded=true`，p1 [280,37,1136,424] 在上 / p2 [280,462,1136,346] 在下，分割线 `dir=col aria-orientation=horizontal aria-valuenow=55`；点 `3` → col、ratio 0.55，上 1 大（p1 [280,37,1136,424]）+ 下 2 并排（p2 [280,462,568,347]、p3 picker [849,462,568,347]）；点 `4` → col 2×2 转置（p1 左上、p2 右上、p3/p4 空 picker，3 条分割线方向正确）；点 `2` → 仍 `dir=col`、上下各 1136×385。
- **最大化/还原**：点 p1 格头「最大化」→ 1 格 [280,37,1136,771]、无分割线；点「还原」→ 回 2 格 col。
- **切回左右**：点「左右排布」→ `dir=row`，两格并排 [280,37,568,771] / [849,37,568,771]，vertical val50。
- **持久化**：`localStorage['dsh.multiview.v1']` 806 B（version 3、dir row、两格会话 id）；`Page.reload` 后水合同一状态（preset 2、row、seeded true），再点侧栏「分屏」→ 两格恢复、正文仍在（87 / 285 字）。
- **窄窗**：`Browser.setWindowBounds` 760×1400（viewport 736×1308）→ row 折成 1 格 + 切换条；真实点「上下排布」→ `dir=col` 两格都显示（p1 [0,85,736,611]、p2 [0,697,736,611]、横向 val50）；恢复 1440×900 后两格上下各 1136×385。
- **console**：每次驱动连接（Runtime.enable 回放 + 实时）**exception 0、error/warning 0**（含 reload 后）；没有 `default binding rejected … orient`。
- **发现的唯一不兼容表现**：顶栏 `.mv-bar-title` 的 `title` = `分屏 · 0.1.106 · DSH 0.3.0-rc.5 尚未验证` —— 功能全部正常，只是 0.1.106 的 `mvHostVerified` 仍把 rc.5 当未验证宿主（本版修复）。

**未重跑的一项**：rc.5 上格内真实模型流式本轮未完成——`valentines` 到 `api.llm.ustc.edu.cn:443` TCP 超时（会话内显示「正在重试模型请求（5/5）… Connect Timeout Error (UND_ERR_CONNECT_TIMEOUT)」），这是 E51 已记录的该机网络限制，非插件问题；rc.5 相对 rc.4 无破坏性 API 变更，本次两格均正常水合并渲染真实会话正文（含「已停止/处理失败」状态卡与 composer）。对话层（格内流式、`ask_user_question`、审批拒绝）此前在 rc.1–rc.4 验过。

**单测层**：`npm test` **121/121 通过**（在既有 tooltip 测试里把 `0.3.0-rc.5` 移入已验证集合并新增 `0.3.0-rc.6` 作为未验证后续 rc）；`scripts/check.mjs` exit 0。

## 0.1.106 — 2026-12-20

### 修复：`multiview.pane.orient` 的默认键与宿主 `workspace.openLocal` 冲突（`Mod+Alt+O` → `Mod+Alt+L`）

DSH 的快捷键注册表会把每个命令的 `desktop:*` 默认键在所有平台上逐一校验冲突，**任一平台撞键就整条拒绝**。0.1.105 给方向切换选的默认键 `Mod+Alt+O` 与宿主 `@deepseek-ai/dsh-client-ui-open-in-app` 的 `workspace.openLocal` 默认键相同（desktop 三平台都是 `primary+alt+O`）。0.1.105 发布后，在 invictus live 页面的控制台里读到：

```
dsh-multiview: default binding rejected, registering without one: multiview.pane.orient
Error: Conflicting shortcut defaults: multiview.pane.orient and workspace.openLocal (desktop:macos)
```

即该命令被降级为「无默认键」注册（命令仍可用、可在 设置 → 快捷键 自绑；方向按钮/mvSetAxis 功能不受影响），README/CHANGELOG 里「默认 `Mod+Alt+O`」的说法不成立。web 测试台（`mv105`）没有发现它，因为 Web 端插件本来就不注册桌面默认绑定，宿主不校验 —— 这是真浏览器验收的盲区，由 live 控制台暴露。

- 默认键改为 **`Mod+Alt+L`**（Layout）。已只读扫描 invictus live 上 DSH 0.3.0-rc.4 的 120 个已加载模块（宿主 + 已装插件）：`primary+alt` 桌面默认键已被 `KeyO`（open in app）、`KeyB`（layout / sidebar right）、`Enter`（sidebar right）、`KeyT`（browser）、`KeyP`（files）、`Comma`（settings）占用；`KeyL` 在所有模块的所有 `alt` 修饰键默认绑定里零命中（`page.refresh` 只在 web 平台用 `primary+alt+KeyR`，桌面是 `primary+KeyR`；本插件不在 web 注册默认键）。`i18n.ts`、README、VERIFY-BY-HAND 同步为 `Mod+Alt+L`。
- 回归测试（`test/boot.test.mjs`）：读取注册到宿主的 `defaults`，断言每个命令在 `desktop:macos/windows/linux` 都有默认键、插件内各默认和弦互不重复、`orient` 的默认键是 `KeyL`、不在 web 注册默认键，且任何 `primary+alt` 默认键不在宿主已占用的 `KeyO / KeyB / Enter / KeyT / KeyP / Comma` 之列。`npm test` **121/121 通过**（测试数不变：在既有 boot 测试中追加断言）。
- 方向切换功能本体（`mvTranspose`、方向 chips、窄窗等）与 0.1.105 完全相同，已由 E75 真浏览器验收覆盖；本版只修默认快捷键这一处，无其他行为改动。

## 0.1.105 — 2026-12-20

### 新增：可切换的排布方向（左右 ⇄ 上下）——长屏也能上下二分屏

2 格与 3 格的预置方向原先写死为左右：`mvPreset` 只造 `row` 树，`mvShapeTo` 换格数时总回到它，除了拖比例与交换格位，使用者无法把两格改成一上一下。布局模型本身早已是任意 `row`/`col` 二叉树（渲染、拖拽、键盘分割线、保存的视图、最大化都按 `dir` 工作），所以改动只在「方向」这一层：

- `mvTranspose(node)`：把树里每个 `row` 分裂与 `col` 分裂互换（对合：做两次回到原树），保留 pane id、会话、阅读顺序与所有 `ratio`。
- `mvPreset(count, axis)`：`axis='col'` 时返回原预置的转置孪生——2 格 = **上下等分**；3 格 = **上 1 大（55%）+ 下 2 并排**；4 格 = 2×2 的转置（等分时几何仍是 2×2，象限按阅读顺序旋转）。
- 舞台顶栏在 `2` `3` `4` 旁新增两个方向按钮（`左右排布` / `上下排布`，带图标的 chip，`aria-pressed` 标注当前方向）：点一下**当前分屏立即转置**；同一方向再点是无操作，不会重建已拖好的比例。之后 `2`/`3`/`4` 换格数时沿用当前布局根分裂的方向——方向不需要新的持久字段，布局树本身就是「记忆」，已保存的横/纵视图天然共存与恢复。
- 首次打开（没有已保存布局的新 profile）：若舞台高于宽，默认就是上下排布（`mvSeedStageAxis`）；一旦有保存布局或用户显式选过方向（`seeded`），窗口尺寸变化与重开面板都不会自动翻转。
- 窄窗判定方向感知：`mvStageNarrow(width, height, axis)`——左右布局仍是宽 `< 900` 或高 `< 520` 折成单格；上下布局只受高 `< 520` 与单格宽度下限 `宽 < 520` 约束（原来 1080 宽竖屏去掉侧栏后舞台约 800px，会被 `宽 < 900` 提前折成单格，方向切换根本无从显示）。
- 新快捷键（命令 `multiview.pane.orient`，可在设置里改键）：在两个方向间切换；仅分屏面板激活时生效。0.1.105 原拟默认 `Mod+Alt+O`，发布后发现与宿主 `workspace.openLocal` 冲突而被宿主拒绝，**0.1.106 改为 `Mod+Alt+L`**（见上）。
- 调试口（仅 loopback）新增 `axis()` 与 `orient('row'|'col')`。

### 验证（单测层 + 真浏览器）

**真浏览器验收（2026-12-20，valentines 持久测试台 `mv105`：DSH 0.3.0-rc.4 web host 43500 + headless Edge CDP 9350，profile 由 `dsh-multiview-0.1.105.tgz`（commit `0ab1e24`）安装；boot entry rev `ab989ec87023`、`__mvDebug.version=0.1.105`；headless Edge 真实鼠标/键盘输入 + DOM probe + 9 张截图）**：
- `VERIFY-BY-HAND` §1.11：两格绑定真实会话「要求只回复 DONE」（161 字/flow 5）与「回复“OK”即可」（155 字/flow 5）；真实拖动竖向分割线 50→55（ratio 0.550176）；真实点「上下排布」chip → `dir=col`、ratio **保持 0.550176**、p1 [280,37,1136,424] 在上 / p2 [280,462,1136,346] 在下、分割线 `dir=col` `aria-orientation=horizontal` `aria-valuenow=55`、`aria-pressed` col=true/row=false、两会话正文/标题保留；再点「左右排布」立即还原（p1 [280,37,624,771]、p2 [905,37,511,771]、vertical/55）。
- §1.12：保持上下，真实点 `3` → `dir=col`、ratio 0.55；p1 [280,37,1136,424]（上大格）＋p2 [280,462,568,347]（下左）＋p3 [849,462,568,347]（下右，空 picker）；横向分割线 val=55、底部竖向 val=50；`3 格` active、col pressed=true。点 `4` → 2×2 转置（col pressed=true、4 active）：p1 左上 [280,37,568,385] DONE、p2 右上 [849,37,568,385] OK、p3 [280,423,568,385]、p4 [849,423,568,385]（两个空 picker）；3 条分割线方向/位置正确。点 `2` → 仍 `dir=col`（方向被记住），p1/p2 保持 DONE/OK 且上下各 1136×385。
- §1.13：真实窗口 `Browser.setWindowBounds` 调成 980×1400（viewport 956×1308、root [56,0,900,1308]）＋清 `localStorage['dsh.multiview.v1']` ＋ reload 得到全新 profile（`seeded=false`、views 0）；点侧栏图标「分屏」→ **首次就是 `dir=col`**：p1 自动绑定主视图 DONE [56,37,900,635]、p2 picker [56,673,900,635]、横向分割线 val=50、两格都显示（宽 900 ≥520、高 ≥520）；`col` pressed=true。随后点「左右排布」→ `dir=row`、`seeded=true`；reload 后 `dir=row, seeded=true`（stored 281 B），重开面板仍 `dir=row`、两格并排 450×1271 —— 显式选择与已存布局在竖屏上均**不会**被自动翻转。
- §1.14：真实窗口 760×1400（viewport 736×1308、root [0,48,736,1260]）时：`dir=row` → 折叠为 1 个 pane + 2 个切换器 chips、无分割线；真实点「上下排布」→ `dir=col`、**两格都显示**（p1 [0,85,736,611]、p2 [0,697,736,611]、横向分割线 val=50、stripChips=0）——不再因宽 <900 折叠。窗口 520×1400（viewport 496、root 496×1260）→ col 也折叠（1 pane + 2 chips）；窗口 1100×520（viewport 1076×428 <520）→ col 折叠（1 pane + 2 chips）。
- 快捷键 `Mod+Alt+O`：desktop-only 默认绑定；本测试台是 **web host**（插件设计：Web 端默认不绑键），派发 Ctrl+Alt+O 后方向不变（符合设计）；其命令注册与 `resolve().run()` 行为由单测覆盖（`multiview.pane.orient` 在 boot 注册清单中）。桌面壳默认键的真机按键未验（待桌面安装后人工确认）。
- 截图（`plugin-developer\.tmp\tb\shots\`，9 张）：01 左右两格、02 上下两格（55/45）、03 三格上下、04 四格上下（2×2 转置）、05 竖屏首开默认上下、06 显式左右、07 736 宽左右折叠单格、08 736 宽上下两格、09 496 宽上下折叠单格；肉眼核对工具栏 chips 未溢出、高亮正确。

**单测层**：`npm test` **121/121 通过**（新增：转置对合/翻转全部方向且只翻方向；`col` 预置是 `row` 的精确转置；`mvShapeTo` 沿用根方向、显式 axis 可覆盖；方向感知窄窗边界 900/520；方向按钮点击→立即转置、`aria-pressed`、重复点击无操作、3 格上下预置、转置两次还原同一棵树、快捷键切换；新竖屏首开默认上下、显式选左右后重开不被翻转、已存左右布局在竖屏不被翻转；700×900 上下两格不折叠、左右在 700 宽折单格、单格宽 <520 折单格、1400 宽恢复两格）。`scripts/check.mjs` 通过。

真浏览器验收已按 `docs/VERIFY-BY-HAND.md` §1.11–§1.14 在 valentines 测试台 `mv105` 通过（见上）；桌面壳专属项（默认快捷键的真机按键）待桌面安装后人工确认。0.1.105 随后于 2026-12-20 发布（tag `v0.1.105`，CI run `50605080574`，npm latest）；发布后在 invictus live 控制台发现其默认键 `Mod+Alt+O` 与宿主冲突被拒 → 0.1.106 改为 `Mod+Alt+L`（见上）。

## 0.1.104 — 2026-12-18

### 修复：0.3.0-rc.x 上多格分屏只有主视图会话显示内容，其余格只有外壳（消息空白）

**现象**：DSH 0.3.0-rc.4（live `invictus`，0.1.103）里打开 4 格并绑定 4 个会话后，只有打开分屏前主视图正在显示的那个会话有消息；其余格的标题、`data-content-phase=active`、composer 和页脚统计（轮数/步数/tok）都在，`[data-conversation-content]` 也挂载正常，但 `conversation.chat.flow` 为空（0–1 个子节点，至多只有「深度求索中」）。隔离复现（`valentines` rc.4 `mv4`）：宿主 session 事件其实已加载（`openState=open`，事件 78/26/21 条），但 `uiConversation` 的 `BoundConversation` 未装配（`activeTargets=0`、`groupedEntries=0`）。

**根因**：DSH 0.3.0 起的 `uiConversation.retainedConversation(owner)` 只在 `retainInfo.retainedFacets.conversation > 0` 时为保留会话提供对话数据。宿主的 `mainView` / `sidebarView` / `sidebarChat` 调用 `sessions.retain` 时都传 `{ facets: { conversation: true } }`；插件 `PaneHost` 只传 `{ source: 'multiview' }`，所以非主视图的 pane 拿不到对话装配。

**修复**：`PaneHost` 的 `PTX.sessions.retain(sessionId, …)` 增加 `facets: { conversation: true }`（`src/client/pane.ts`，重建 `client.js`）。rc.2/rc.3 的宿主已解构该选项；0.2.2-rc.1 只解构 `{ source, signal }`，多余字段被忽略；`engines.dsh` 不变。

**验证**（隔离 rc.4 web host `mv4`：`valentines`，DSH `0.3.0-rc.4/63fc956`，把 `dsh-multiview` 的 `client.js` 替换为本构建产物，headless Edge CDP 9337，`__mvDebug.version=0.1.104`）：
- 真实点击主视图会话「仅回复 OK 指令」→ 侧栏「分屏」→ 4 格 → 绑定 4 个不同会话：修复前 p1 有内容（flow 16 子节点 / 269 字），p2/p3/p4 `flowChildren=0`、`nodeSlots=0`；修复后四格全部渲染：`flowChildren` 16/22/5/5、`nodeSlots` 19/29/9/7、`textLen` 269/939/450/179。
- 换绑到从未打开过的会话立即渲染（5 个 flow 子节点 / 180 字）；清空一格回到 picker 后重新绑定另一会话恢复（22 个 / 939 字）。
- 探针版核对（同构建 + 仅测试 home 的 `__hostProbe`）：修复后 p1–p4 的 `uiConversation` 均为 `activeTargets=1`、`groupedEntries` 16/22/5/5；修复前 p2/p3/p4 为 `activeTargets=0`、`groupedEntries=0`（宿主事件已加载）。
- 测试：`npm test` 114/114（新增「every pane retains its Session with the conversation facet, so the host assembles its chat」）；`scripts/check.mjs` exit 0。

## 0.1.103 — 2026-12-18

### 修复：0.3.0-rc.x 宿主上顶栏提示仍写「尚未验证」

`mvHostTitle` 的已验证判定还停在 0.2 线（正则只认 `0.2.1` / `0.2.2`），所以 0.3.0-rc.1–rc.4 上悬停顶栏都会多出一段「DSH 0.3.0-rc.x 尚未验证」。新增 `mvHostVerified(version)`：0.2.1、0.2.2 两条线照旧整线静默；0.3 线逐条点名已跑过的 `0.3.0-rc.1`–`0.3.0-rc.4`；其他宿主（`0.3.0-rc.5`、`0.3.0`、`0.3.1`、`0.4.0-rc.1` 等）照旧追加提示。`test/boot.test.mjs` 新增一例对真实 bundle 的渲染断言：7 个已验证宿主不得带提示，9 个未验证宿主必须带提示并写出宿主版本。

### 验证：DSH 0.3.0-rc.4

- rc.4 隔离 combo（`valentines`，21 bundles，含 `dsh-multiview 0.1.102`，headless Edge CDP 9333）：首载 + reload ×6，`boot` = `0.3.0-rc.4/63fc956`，`TOTAL_DEFINE_WARNINGS=0`、`TOTAL_ERRORS=0`（agent-0004 的 combo；本插件加载/自检）。
- rc.4 上的本插件探针（同一 combo web host，无模型 provider）：`__DSH_BOOT__.release.version = 0.3.0-rc.4`、`__mvDebug.version = 0.1.102`；真实指针点「分屏」→ 2 格（p1 + p2 选择器）；2/3/4 格 = panes 2/3/4、slots 2/4/6、dividers 1/2/3；最大化 → 1 格、0 slot、0 divider；还原 → 4/6/3；拖 divider `aria-valuenow` 50→64；`localStorage['dsh.multiview.v1']` 282→384→485→500 B；reload 后 `state.preset=4` 由存储水合，但该无会话 profile 重新打开面板时 reconcile 回落到默认 2 格。
- 初测时未在 rc.4 上重跑格内流式 / `ask_user_question` / 审批拒绝：该 combo web host 无模型 provider（界面为「请选择模型」）。对话层的证据当时仍是 rc.3 TokenWorks 0.3.3 的 E60–E63 与 rc.1/rc.2 的更早记录（后由 rc4chat 流式与 rc4drive 提问/审批补测，见下）。
- （同日补充）`rc4chat` profile（配了 provider 的 rc.4 web host）：`dsh-multiview 0.1.103` 的顶栏 tooltip 实测 `分屏 · 0.1.103`（不再出现「尚未验证」）；**格内真实流式通过**（发「只回复 OK 两个字符，不要任何解释。」→「已完成，用时 17秒」+ `OK`，28.8K tok，deepseek-flash High）。`ask_user_question` 与审批拒绝**未**在 rc.4 重跑（自动化驱动卡点：空白 hero 的发送按钮 disabled、treeitem 单击未切换会话；非插件报错）。
- （同日补充二 · agent-0004 用隔离 `rc4drive`（与 rc4chat 同配置的 rc.4 + `dsh-multiview 0.1.103`；host 43269 / Edge 9336）补测）**rc.4 的 `ask_user_question` 与审批拒绝通过**：提问卡出现在分屏 p1 格内（`button[role=radio][aria-label=A]`，提交按钮初始 disabled）→ 真实鼠标点 A 后 `A=true / B=false`、提交 enabled → 点提交 → 卡片显示「1/1 已回答 … A」→ 模型回复「你选了午餐 A。」（2 步，51.7K tok）。审批：模型走 `cua_run_code` 发起 `danger-full-access` 提权 → 格内出现审批卡（拒绝 / 允许一次）→ 真实鼠标点「拒绝」→ 卡片显示「失败」→ 模型回复「已通过本环境中的 cua_run_code 发起 danger-full-access 提权请求，系统返回：审批被拒绝。因此 echo approval-probe 未执行，我也没有重试或绕过审批。」（约 1 分 7 秒、89.4K tok）。
- （同日补充）`dsh-multiview 0.1.103` 也在真实 TokenWorks 0.3.3（DSH 0.3.0-rc.3）上升级复验：tooltip `分屏 · 0.1.103`、2/3/4 格、最大化/还原、拖 50→65、格内流式回 `OK`（11s、24.8K tok）。

### 兼容范围

`engines.dsh` 不变（`>=0.2.1-rc.5 <0.2.2-0 || >=0.2.2-rc.1 <0.2.3-0 || >=0.2.3-rc.1 <0.3.0-0 || >=0.3.0-rc.1 <0.4.0-0`）。README / README.zh.md 的支持矩阵加入 0.3.0-rc.4 并写明 rc.4 只验到布局层。

## 0.1.102 — 2026-12-14

### 适配 DSH 0.3.0-rc.1

宿主 0.3.0 把「预发布版本只能被同一元组上的预发布比较器匹配」这条 semver 规则暴露得比以往更彻底：把上界从 `<0.3.0-0` 放宽到 `<0.4.0-0` **并不能**让 `0.3.0-rc.1` 通过——那条比较器的元组是 `0.4.0`。必须显式点名 0.3 线：

```text
>=0.2.1-rc.5 <0.2.2-0 || >=0.2.2-rc.1 <0.2.3-0 || >=0.2.3-rc.1 <0.3.0-0 || >=0.3.0-rc.1 <0.4.0-0
```

实测（node-semver 7.8.6，`satisfies()` 默认选项）：

| 候选范围 | `0.3.0-rc.1` | `0.3.0` | `0.3.0-alpha.1` | `0.4.0` |
|---|---|---|---|---|
| 旧范围（止于 `<0.3.0-0`） | ❌ | ❌ | ❌ | ❌ |
| `>=0.2.1-rc.5 <0.4.0-0` | ❌ 仍拒 | ✅ | ❌ | ❌ |
| `… \|\| >=0.2.3-rc.1 <0.4.0-0` | ❌ 仍拒 | ✅ | ❌ | ❌ |
| **本版采用** | ✅ | ✅ | ❌ | ❌ |

`scripts/check.mjs` 的语义断言随之更新：现在必须接受 `0.3.0-rc.1`/`0.3.0`，必须拒绝 `0.3.0-alpha.1`/`0.4.0`，并要求清单里逐条枚举每一条预发布线（`<0.2.2-0`/`<0.2.3-0`/`<0.3.0-0`/`<0.4.0-0`）。

### 验证：0.3.0-rc.1 隔离实例（真实宿主，非桩）

在 `valentines`（`100.72.133.88`）上用 npm 版 `@deepseek-ai/dsh@0.3.0-rc.1` + 独立 `DSH_HOME`（`C:\Users\king_\dsh030\home`）+ 自定义 profile `mv030` 起隔离 web 实例，工作树以 overlay 挂载，全程未写任何正式 profile。

| 检查 | 结果 |
|---|---|
| 客户端 apply | `window.__mvDebug.version = 0.1.101`（升级前基线） |
| `main` 槽位 | `mainKeys = [plugins, multiview, conversation, schedules]` |
| 面板挂载 | `activePanel = multiview`；`[data-multiview]`/`.mv-strip`/`.mv-body` 齐全 |
| 2 / 3 / 4 格 | `.mv-pane` = 2/3/4，`.mv-slot` = 2/4/6，分隔线 = 1/2/3 |
| 最大化 / 还原 | 4 格 → 1 格（slot 0、无分隔线）→ 4 格 |
| 持久化 | `localStorage['dsh.multiview.v1']` = 485 B，`version: 3`，嵌套 split 结构 |
| 侧栏入口 | `sidebar.panellist` 的「分屏」项已注册并可见 |
| 运行时错误 | exception / `console.error` / `console.warn` **均为 0** |

0.3.0-rc.1 上未发现需要改客户端代码的 API 断裂：`slots.inject/register/entries`、`layout.selectPanel`、`layout.panelInfo`、`sessions.list`、`workspaces.list`、`locale.bind/register`、`shortcuts.register` 的现有调用形式全部照常工作。

**仍未验证**（本机隔离实例没有模型凭据，页面停在登录闸门）：格内真实对话流式、格内 `ask_user_question`、格内审批拒绝、`sessions.retain` 与内嵌 Conversation 的完整链路、拖拽与跨重启恢复。这些要在真实宿主（`valentines` 桌面版已是 0.3.0-rc.1）上补验，结论见协作中心 `projects/plugins/dsh-multiview`。

## 0.1.101 — 2026-11-16

### 修复：从侧栏「聚焦」打开一个已在分屏里的对话，结果新建了一个分屏

报告场景：人停在未分屏的对话 A 里，点侧栏某会话 B 的「已在分屏中，点击聚焦」。预期是切到 B 所在的分屏并聚焦 B 的那一格；实际却以 A 建了一个新的分屏。

三个独立缺陷叠在一起，缺一不可：

| # | 缺陷 | 修复 |
|---|---|---|
| 1 | 行操作只看**当前布局**是否含该会话，没查已存视图；于是把 B 塞进当前布局（必要时扩格），`mvSyncView` 就把它捕获成一个新视图 | 新增 `mvSessionInAnySplit()`；已在任何分屏里的会话走 `mvOpenForSession()` 恢复它所属视图，不再改动当前舞台 |
| 2 | 面板挂载时，挂载 effect 一律按「你正在看的对话」重建舞台，把上一步刚排好的布局覆盖掉 | 新增挂载目标：行操作先登记要去哪个会话，挂载 effect 优先消费它 |
| 3 | 恢复视图时优先保留旧焦点 id，于是焦点留在**另一格**（宿主在挂载时还会再抢一次焦点） | `mvOpenForSession(id, { focusHolder })` 让显式点击的会话优先；挂载后再做一次有上限的落点（800ms、遇用户点击即停） |

真机验证（隔离 web 实例 + CDP，初态：舞台是 DSH-Codex-Advisor / Alicat，已存视图 `v-bc` = DSH-Loci / DSH-Multiview）：点击前 `panel=null, view=null`；点击后 `panel=multiview, view=v-bc, focused=p1(DSH-Loci), panes=[DSH-Loci, DSH-Multiview], views` 仍只有一个 —— 没有新建分屏。

回归测试：`test/sidebar-focus.test.mjs` 三条（恢复已存视图 / 普通开面板保持原舞台 / 不在任何分屏的会话仍然被加入），失败用例在修复前全部为红。

## 0.1.100 — 2026-11-13

### 修复：侧栏会话行与右键菜单的图标/文字没和原生对齐

宿主自己的行内操作按钮是 24×24 里画 **14px** 图标；菜单行是 8px 内边距 + **14px** 图标 + 6px 间距，所以文字落在 28px。

我们两处都用了 16px 字形：

| 位置 | 原生 | 修正前 | 修正后 |
|---|---|---|---|
| 右键菜单行图标 | 14×14 @ (8,10) | 16×16 @ (8,9) | 14×14 @ (8,10) |
| 右键菜单行文字 | 左偏移 28 | 左偏移 **30** | 左偏移 28 |
| 行内悬停按钮图标 | 14×14 | 16×16 | 14×14 |

两条 CSS 收口（`.mv-menu-row > svg`、`.mv-row-action > svg`），字形本身不变。实测七行几何完全一致（icon 14×14@8,10；text@28,7；行高 34）。

## 0.1.99 — 2026-11-12

### 见贤思齐：读了同类插件的 README

对一个稳定日活的同类插件（`dsh-split-workspace`）做了对照。它的功能边界比我们宽（不限格数、拖拽自由排布、
侧栏拖入），但**最该学的不是功能，是它把"装完不生效怎么办"写在了显眼处**：

> 如果看不到分屏入口：确认至少有 2 个会话、插件未处于安全模式，并检查 DSH 版本是否匹配。

我们恰好刚亲身踩过这个坑：profile 里装的是 `0.1.98`，界面跑的还是启动时加载的旧 bundle，
**而屏幕上没有任何地方能看出这件事**。

### 修复：面板标题的提示里现在写着正在运行的版本

`mvHostTitle()` 原本只报宿主版本（且只在宿主未经校验时才说话），标题提示因此基本是重复文字。
现在它恒为 `分屏 · <版本>`，宿主未经校验时再追加一句。悬停即可回答"我到底在跑哪个版本"。

### 文档：两处补充

中英文 README 各加一节「看不到分屏入口时 / When the Split icon is missing」，按可验证的顺序列出：
完整退出重开 → 插件已启用 → **对照提示里的版本** → 宿主版本满足 `engines.dsh` → 面板列表只有三项。

### 考虑过但没做的两件事

- **2 格上下堆叠**：同类支持，我们只有并排。数据模型里 `dir: 'col'` 已存在（3 格与 4 格都在用），
  缺的只是入口。但为一种排布加一个芯片或隐藏交互，成本高于收益，**明确记录为"考虑过、暂不做"**。
- **侧栏会话拖入格子**：宿主拥有侧栏行，需要它配合 HTML5 拖拽；我们已有的悬停按钮 + 菜单项覆盖了同一动作。

### 验证

- 测试 108 → **109**：面板标题提示必须包含版本号，且与运行中 bundle 的版本一致。
- `check.mjs` 通过（中英文案键数仍配对）。



## 0.1.98 — 2026-11-12

### 补齐二十轮没有落盘的记录

协作中心的 `LOG.md` 停在第 50 轮，之后 `0.1.80`–`0.1.97` 共十八个版本、二十轮工作**没有任何记录**。
这不是格式问题：如果会话被中断，这些判断依据与踩过的坑就没了。

已按原文件的字段规范补写三段（按主题合并，不逐版流水）：

1. **宿主契约核对**（R51–R55）：解析 asar 读宿主源码，核实状态形状、会话行字段、workspace 快照；
   同时修掉退避从未生效、离线被报成"不支持"等四项静默缺陷。
2. **注入控件视觉对齐**（R56–R59）：菜单行几何、按钮尺寸、圆角刻度、浮层规格；含"差点加投影"的自我纠正。
3. **空值/可见性/字符**（R60–R70）：分组标签塌成空串、空白标题、空转的快捷键、焦点落在看不见的格子上、
   补 fuzz 盲区、emoji 被劈开。

同时更新 `PROJECT.md` 的事实字段（HEAD → `b664eb3`、版本 → `0.1.97`、npm → `0.1.97`、
当前状态段重写为真实质量面），新增证据行 **E27**（注入控件与宿主几何零差值），并把 `INDEX.md` 的
`last_log` 推到 2026-11-12。

`bin/check-docs.py` 现在对本项目**零错误**（剩一条"回填导致日期非升序"的警告，规则本身允许诚实回填）。

### 新增守卫：CHANGELOG 不得与版本脱节

版本号写在四处（`package.json`、`i18n.ts`、验收清单、`CHANGELOG`）。前三处早有守卫，**CHANGELOG 顶部
没有**——发版时若忘了写新条目，发布说明会以旧版本号打头且无人发现。现在构建会拦住。

变异验证两项全部失败（顶部条目标成旧版本、把版本行降级为三级标题）。



## 0.1.97 — 2026-11-12

### 修复：标签截断会把 emoji 劈成两半

窄屏切换条上的会话标签用 `title.slice(0, 14)` 截断。`slice` 数的是 **UTF-16 码元**，而一个 emoji
占两个码元——切在中间就渲染出**半个字符**（替换符）。保存的分屏名上也有同样的 `slice(0, 60)`。

新增 `mvClip(text, max, ellipsis)`：按**码点**遍历后再切，任何字符都不会被劈开。两处截断都改用它。

顺带确认了另一件事：中文每字一个码元，14 个汉字比 14 个拉丁字母宽得多——宽度差异交给 CSS，
**截断只负责不破坏字符**。

### 验证

- 测试 104 → **108**：emoji 跨截断点保持完整、恰好等于上限时不加省略号、非正上限的退化行为、
  60 字上限按字符计数。
- 变异验证两项全部失败（改回按码元计数、`split('')` 按码元拆）。
- `check.mjs` 的 U+FFFD 守卫只管源码文本，管不到运行期切片——这条是它覆盖不到的地方。

### 我又写错了两处断言

`mvClip('abc', 0, '…')` 我断言成 `'abc…'`，实际是 `'…'`——**零上限就该只留标记**。负上限同理。
改的是断言，不是实现：`slice` 一个都不保留时，"什么也不留" 比 "全都留下" 更符合上限的本意。



## 0.1.96 — 2026-11-12

### 先补 fuzz 的两个盲区，它立刻抓到一个 bug

前两轮的 bug 都是"想出来的"，而项目里本来就有 20,000 步的状态 fuzz。为什么没抓到？因为它有两个盲区：

1. **没有任何"改焦点"的操作**——fuzz 只在绑定时被动改变焦点；
2. **假宿主根本没有 `archivedSessionIds`**——归档路径从未被执行。

补上之后（焦点通过**真实快捷键命令**驱动，归档集合可变），新增不变量 **I9：放大时焦点必须等于放大格**，
第一次运行就失败了：

```
FAIL seed=4 step=29 op=bind
  I9 focused "p2" while "p1" is maximized
  trail: ... -> maximize -> resize -> bind
```

**`bind` 会把焦点移到被绑定的格，却不退出放大状态。** 于是键盘操作落在看不见的格子上——正是上一轮修的那类问题的另一条入口。

### 两个设计意图的冲突

修的时候撞上一条既有测试：*"绑定无关格子不应丢掉放大声明，用户还在看它"*。

它与"焦点必须可见"看似矛盾。两者同时成立的条件是：**焦点跟随动作，除非那会把它移出放大格**——
而这恰好就是"声明保留"的那种情况。顺序很重要：先由内容规则决定声明是否存活，再由结果推导焦点，
所以把正在看的会话移走时，焦点会落到接收它的格子上。

### 让规则无法再被遗忘

焦点可见性原本写在 `mvFocus` 和 `mvBind` 各一份，第三条路径（`mvRemovePane`）就漏了。
现在它是 `mvCommit` 的**后置条件**（`mvKeepFocusVisible`）——任何变更都过这一关，新路径不必记得。

### 验证

- 状态 fuzz **40 seeds × 500 步 = 20,000 次变更，零违规**（含 I9）。
- 测试 104/104，其中一条钉住"绑定无关格子时焦点仍停在正在看的格上"。
- `check.mjs` 通过。



## 0.1.95 — 2026-11-12

### 修复：焦点可以落在看不见的格子上

放大某一格时，屏幕上只有那一格。但 `Mod+Alt+←/→`（以及 `J`）只改 `focused`，不动 `maximized`：

```
maximized = p1, focused = p2   ← 屏幕显示 p1，键盘操作落在 p2
```

后果不是"看不见"这么轻——紧接着按 `Mod+Alt+W`（关闭）关掉的是**你看不见的那一格**，
按 `M` 也会把放大状态跳去别处。

现在 `mvFocus` 有明确规则：**焦点离开放大格时，放大状态一起退出**。不变量因此变成
「`focused` 永远是屏幕上可见的那一格」。

### 同族的第二处：被清空的格子还能占着放大

`mvToggleMaximize` 拒绝放大空格子，格头也隐藏了这个按钮。但存在**间接路径**：先放大，之后那格的会话被归档——
`mvClearArchived` / `mvReconcile` 只把格子清空、不移除叶子，于是放大声明留在一个空格子上，
舞台变成**全屏选择器挡住所有其他对话**，正是设计上要避免的场景。

新增 `mvValidMaximized(maximized, layout)`：放大声明只在"格子仍持有会话"时保留，两条清理路径都应用它。

### 验证

- 测试 102 → **104**：放大后切焦点必须退出放大且落到相邻格；归档掉被放大的会话必须放弃放大声明。
- 变异验证三项全部失败（焦点可离开放大格、清空后保留声明、叶子消失后保留声明）。

### 两次无效的变异

1. **第一次忘了重建**——测试跑的是打包产物，只改 TS 等于没改。补上 `build.mjs` 才咬住。
2. **第二次只拆了一条调用路径**——两条清理路径都会维护这条不变量，拆掉一条另一条仍然兜住。
   改为**直接破坏不变量本身**（让 `mvValidMaximized` 无条件返回原值）后正常咬住。

教训：变异要打在**规则**上，不是打在某个调用点上。



## 0.1.94 — 2026-11-12

### 修复：`Mod+Alt+J` 在没有格需要你时什么都不做

这是产品最核心的快捷键之一（"跳到需要你处理的格"）。原实现：

```js
const next = mvNextAttention(state, mvStatusSnapshot())
if (next !== null) mvFocusPane(next)
```

没有格需要你时，**这个键被静默吃掉**——用户无法区分"现在没有事需要我"和"这个快捷键坏了"。
键盘优先的产品里，一个有时会毫无反应的键，等于半个坏键。

现在：没有格需要你时**跳到下一格**。规则一句话说清——"带我去需要我的地方；如果没有，就往前走"。
这个命令只在分屏面板是当前面板时才响应（其他面板下返回 `pass`），所以移动永远发生在用户眼前。

### 顺带修正了两处文档

- `README.md` / `README.zh.md` 的快捷键说明补上"没有格需要你时会跳到下一格"。
- `docs/VERIFY-BY-HAND.md` 的 **2.4 断言是旧行为**（"只有运行中的格时按 J → 不跳转"），已改为
  "跳到下一格"——否则验收清单会验证一个已经不存在的规则。

### 验证

- 场景测试（101 → 102）：全部空闲时按键**必须**改变焦点；有格等待时仍优先跳到该格（不能被"往前走"覆盖）。
- 变异验证两项全部失败（恢复静默、忽略注意力直接往前走）。

### 一次无效的验证

第一次变异显示 MISSED。原因不是测试没咬住，而是**我的变异脚本忘了重建**——测试跑的是打包产物
`client.js`，只改 TS 源码不重建等于没改。补上 `build.mjs` 后两项都正常咬住。

这条我记录下来：**变异必须重建**，本项目早就踩过，这次又踩了一次。



## 0.1.93 — 2026-11-12

### 审计：所有 `??` 用法，找出"把空值当有值"的同类

上一轮修的是工作区分组标签。这一轮把代码里 **43 处 `??`** 逐条过了一遍，找出同族问题：

#### 1. 格子的标题会是空白

```js
const title = sessionId === null ? T('empty') : mvTitle(sessionId) ?? T('empty')
```

宿主会 trim 会话标题，所以**没有标题的会话带的是 `''`**——不是 nullish，`??` 直接放行，格子的标题栏是空的。
宿主自己的侧栏在同样情况下显示「未命名」（`node.title || t("session.untitled")`）。

新增纯函数 `mvDisplayTitle(title, fallback, unknown)`：区分三种情况——未知会话（显示"选择一个会话"）、
已知但无标题（显示「未命名」）、正常标题（trim 后显示）。新增 `untitled` 中英文案。

#### 2. 安装失败时可能"没有错误信息"

```js
const message = operation?.message ?? operation?.failureCode ?? state
```

市场返回空消息时，用户看到的是一条**空白错误**。新增 `mvFirstText(candidates, fallback)`：取第一个
**非空白**的候选，数字与布尔当作值而不是缺失。

### 验证

- 测试 95 → **101**：无标题/全空格/未知/超长数字标题、首个非空文本的完整取值表。
- 变异验证：标题四项（放行空标题、不 trim、未知会话当无标题、falsy 当缺失）全部失败。
- `check.mjs` 通过（中英文案键数仍配对）。

### 明确没改的

`customName ?? ...`（`store.ts`）**无需改**——那一处的左侧已在写入时保证"非空或 undefined"，
审计确认后不动。这类判断本身是这轮的主要产出：43 处里只有 3 处是真问题。



## 0.1.92 — 2026-11-12

### 修复：工作区分组标签可能变成空字符串，连带整组消失

选择器里的回退链看起来是三级：

```js
item.title ?? String(item.path ?? '').split(/[\\/]/).pop() ?? item.workspaceId
```

但 `??` **只跳过 null/undefined**，而这里两个分支都会产出**空字符串**：

- `title` 是 `''`（或全空格）→ 直接返回 `''`
- `title` 缺失、`path` 也缺失 → `String('')` → `''` → `.split()` → `['']` → `.pop()` → `''`，**不是 nullish**，所以不会走到 `workspaceId`

后果是连锁的：分组标签为 `''` → 渲染出一个空的 group 元素；而"是否显示分组头"的判断是
`groups.filter(g => g.label !== '').length > 1`，于是**多个工作区时分组整体静默消失**，列表变平。

现在回退链移进纯函数 `mvWorkspaceLabel`，每一步都把空白当作缺失：标题 → 路径末段（容忍结尾斜杠、
盘符根）→ workspaceId → 空字符串（明确表示"没有可用信息"）。

### 验证

- 测试 92 → **95**：空白标题、全空格标题、缺失标题、结尾斜杠路径、盘符根、全空条目。
- 变异验证四项全部失败（接受空标题、不 trim、不过滤空路径段、返回 undefined 而非空串）。

### 我写错的断言

最初断言"盘符根 `C:\` 没有末段，应回落到 id"，实际会得到 `C:`——**这是一个合理的标签**，
是我的期望错了，不是实现错了。改成断言 `C:`。

### 顺带核对

`workspaces.list.getSnapshot().items` 里 `sessionIds` / `workspaceId` 两个字段，确认是宿主自己在
`owningGroupKey` 里用同一组字段（`workspace.sessionIds.includes(...)` → `workspace.workspaceId`），
选择器的分组依据成立。



## 0.1.91 — 2026-11-12

### 对齐从"看着像"变成"量出来"

用户报的菜单错位，前面几轮是靠**读宿主样式表**修的。这次补上最后一环：**在浏览器里真的量一遍**。

用插件**真实的样式表**（从 `client.js` 里提取）+ 宿主**真实的令牌值**（从主题包里提取）生成一个离线对照页，
左栏是注入的那一行，右栏是用宿主自身规则渲染的原生项，然后让页面自己报告几何：

```
menu-row   w=252  h=34        icon  sx=8 sy=9  16x16
host-item  w=252  h=34        host  sx=8 sy=9  16x16
delta      dw=0   dh=0        text  dy=0，行内 x 偏移均为 30px
mv-row-action 24×24  ==  host-action 24×24
```

**宽高、图标偏移、文字基线、行内水平偏移全部为 0 差值。**

### 变成常驻测试

截图只能证明一次。新增 `test/parity.test.mjs`：拿宿主样式表里 `._item_1p5el_105` 与
`._action_1mqf1_43` 的**几何声明**（由脚本生成到 `test/fixtures/host-geometry.json`，不是手抄），
与插件规则逐项比对，并且**反向检查**——插件不得声明宿主没有的几何属性。

这条反向检查立刻抓到自己：`.mv-menu-row` 多声明的 `flex-direction:row`（虽是默认值）被要求交代来历，已删除。

### 顺带修掉一个"测试永不运行"的隐患

`npm test` 是**显式文件列表**，新加的 `parity.test.mjs` 一开始根本没被纳入——测试写了却不跑，且没有任何提示。
现在构建守卫会检查 `test/*.test.*` 是否都在测试脚本里；变异验证（把文件从列表里删掉）→ 构建失败。

### 验证

- 测试 89 → **92**，其中三条是几何一致性（菜单项、动作按钮、禁止多余声明）。
- 变异：删除测试脚本里的一条 → `FAIL test/parity.test.mjs must be listed in the npm test script`。
- `check.mjs` 通过。

### 我踩的坑

生成对照页时，`lines.join('\n')` 在经过两层 Python 字符串后**丢了一层转义**，变成真实换行 → JS 语法错误 →
脚本静默不执行，报告是空的。改用 `String.fromCharCode(10)` 后正常。这类"转义在多层脚本间衰减"的坑，
我已多次记录，这次又踩了一次。



## 0.1.90 — 2026-11-11

### 核对：把真实对话嵌进格子的那个调用

这是插件存在的根本——格子里必须是**真正的 Chat**，不是仿制品。它依赖宿主工厂槽
`conversation.content` 的参数。若参数不对，可能静默退化成空态或错误的 phase。

读宿主源码后确认，**宿主自己也这样调用**（`dsh-client-ui-subagent` 的嵌入面板）：

```js
renderFactorySlot("conversation.content", {
  variant: "embedded",
  phase: settling ? "settling" : hero ? "hero" : "active",
  hero
}, { slots: { views: FixedChatConversationView } })
```

与我们完全一致，包括三处细节：

1. `phase` 的取值域是 `settling | hero | active`；
2. `hero` 是布尔；
3. 渲染器的签名是 `renderFactorySlot(name, props, options)`，其中 **`options.fallback` 会被原样传给
   `<FactoryOutlet fallback={...}>`**——所以"宿主没有这个工厂"时的兜底文案是有效的，不是空转。

### 验证

- 新增测试（88 → 89）：渲染 pane 组件并捕获那次工厂调用，断言 name、`variant="embedded"`、
  `phase` 在取值域内、`hero` 为布尔、`slots.views` 是函数、`fallback` 存在。
- `docs/DESIGN.md` 契约表补上这一行。



## 0.1.89 — 2026-11-11

### 核对：快捷键注册契约（产品最核心的承诺）

插件对外承诺"六个命令、全键盘操作"。如果注册形状不对，命令会**静默永不触发**，而本地测试因为
假宿主是自己写的一路绿灯。用 asar 读宿主 `@deepseek-ai/dsh-client-shortcuts` 后确认：

| 契约 | 宿主的实现 | 我们 |
|---|---|---|
| 默认键位的键名 | `definition.defaults[`${runtime}:${platform}`]` | `desktop:windows` 等 ✓ |
| 标签 | `command.label()` 按函数调用 | `label: () => T(...)` ✓ |
| 菜单派发 | `resolve({...context, source:'menu'})`，`status==='handled'` 才 `run()` | ✓ |
| 键盘派发 | 先查 `regions.includes(context.region)`；**桌面 Windows/macOS 跳过该检查** | `regions: ['page','editable']` ✓ |
| 模态 | `context.modal !== null && !command.modals.includes(modal)` 则不派发 | `modals: []` ✓（对话框打开时不抢键） |

顺带确认：`web:*` 不给默认键位是**对的**——宿主对 web 组合键有白名单，声明了会在注册时失败并丢掉命令。

### 验证

- 新增测试（87 → 88）：断言每条命令的 `label` 是函数、`aliases` 是数组、`regions` 含 `page`、
  `defaults` **只声明 desktop**、每个默认键位带 `primary+alt`、`resolve()` 在有面板时返回
  `{status:'handled', run}`。
- `docs/DESIGN.md` 契约表补上这一行。



## 0.1.88 — 2026-11-11

### 样式：视图计数徽标用了 8px 字，低于宿主的最小字号

宿主字号刻度是 **10 / 11 / 12 / 13 / 14 / 16**（按出现次数统计）。我们的 Views 计数徽标写的是 **8px**——
既低于宿主的任何一处文字，也基本看不清。

现在改为 10px，徽标盒从 12px 长到 16px（10px 数字塞进 12px 的圆里会挤），描边与位置同步微调。

### 验证

- 新增守卫：样式表不得出现小于 10px 的字号。
- 变异验证：把 8px 塞回去 → 构建失败并指出 `found 8px`。
- 测试 87/87、`check.mjs` 通过。

### 这几轮的共同来源

用户报的**一个**菜单对齐问题，把我引向宿主的样式表，然后连着找出：菜单行几何、行内按钮尺寸、圆角刻度、
浮层规格、最小字号——共 **5 类**"按感觉写的数值"。每一类现在都有构建守卫钉住。



## 0.1.87 — 2026-11-11

### 样式：弹层与对话框对齐宿主的浮层规格

读宿主样式表后发现我们的浮层规格是自己估的：

| 项 | 宿主 | 我们（原） |
|---|---|---|
| 菜单面圆角 | `--dsw-radius-lg`（16px） | `--dsw-radius-sm`（8px） |
| 菜单与锚点距离 | `calc(100% + 4px)` | `6px` |
| 菜单描边 | `box-shadow: var(--dsw-elevation-prominent)`——即 **0.5px 描边环**（颜色 `border-l1`） | `border:1px solid border-l4`（更重） |
| 对话框圆角 | `--dsw-radius-panel`（28px） | `--dsw-radius-md`（12px） |
| 对话框底色 | `--dsw-alias-bg-layer-2` | `bg-layer-3` |

全部改齐。

### 一个差点做错的决定

我本来打算给弹层加投影（"看起来更立体"）。查了才发现宿主的 `--dsw-elevation-prominent` 解析出来是
`0 0 0 .5px` 的**描边环**，不是模糊投影——这套设计语言是扁平的。加投影反而会偏离。**先查再改，这次省了一次退步。**

### 另一个先确认的前提

`var(--dsw-alias-bg-layer-3)` 与 `border-l4` 都不在 Inspect 的令牌清单里（那是精选集）。若它们未定义，
`background` 会回落到**透明**——弹层直接可透视。写 asar 脚本核对了插件用到的 **18 个令牌**，全部有定义。

### 验证

- 新增守卫四条：弹层必须是 `radius-lg` 且带 0.5px 环；对话框必须是 `radius-panel` 且带环。
- 变异验证三项全部失败（弹层回到 sm、描边换成 1px 边框、对话框回到 md）。
- 测试 87/87、`check.mjs` 通过。



## 0.1.86 — 2026-11-11

### 样式：圆角统一到宿主的刻度

宿主的圆角是一套令牌（`--dsw-radius-xs` 4 / `sm` 8 / `md` 12 / `lg` 16 / `xl` 20 / `panel` 28，
定义在 `dsh-client-ui-theme`）。我们混用了 **6px（8 处）**、8px（3 处）、12px（1 处）三种字面量：

- 6px 在宿主刻度里**没有对应值**，放在 8px 的控件旁边会有细微的违和；
- 主题若调整圆角，插件不会跟随。

现已全部改为令牌（小控件 → `sm`，对话框 → `md`），只剩两类形状保留字面量：2px 的细条、999px 的胶囊。

### 验证

- 新增守卫：样式表里不得出现 3–998px 的圆角字面量，必须用 `var(--dsw-radius-*)`。
- 变异验证两项全部失败（塞回 6px、把对话框写死 12px）。
- 测试 87/87、`check.mjs` 通过。

### 一个先确认再动手的点

写入 `var(--dsw-radius-sm)` 之前，先用 asar 确认**这个令牌真的被定义**（否则 `var()` 解析失败，
`border-radius` 回落到初始值 0，圆角会变成直角——比原来更糟）。确认定义在 `dsh-client-ui-theme` 后才改。



## 0.1.85 — 2026-11-11

### 修复：侧栏行内分屏按钮比邻居小一圈

上一轮修好菜单行之后，把同一套核对用到其他注入点。宿主的会话行动作按钮（`._action_1mqf1_43`）是
**24×24、`--dsw-radius-sm`**；我们写的是 **20×20、圆角 4px**——比旁边的 `…`、归档、置顶小一圈，
放在一起像另一个控件。

现在逐项对齐（尺寸、圆角、`border:0`、焦点环改为宿主的 `1px / offset 2`）。

### 顺带：面板图标终于按宿主要求的尺寸绘制

`sidebar.panellist` 的 owner props 里本来就有 `size`（"Requested square edge in pixels"），
我们一直写死 16px。宿主若要求别的尺寸，图标就会比同排的插件图标差一两像素。现在跟随 `size`，
缺省仍为 16。

### 验证

- 新增守卫：`.mv-row-action` 必须声明 `width:24px`、`height:24px`、`border-radius:var(--dsw-radius-sm)`；
  变异验证两项全部失败（回到 20px、圆角写死 4px）。
- 新增测试（86 → 87）：请求 20px 时 SVG 宽 20，未请求时回落到 16。
- `check.mjs` 通过。

### 说明

视觉效果仍需重启加载 0.1.85 后确认。



## 0.1.84 — 2026-11-11

### 修复：会话行菜单里「在分屏中打开」与原生菜单错位

用户报的问题：在会话行的 `…` 菜单里，插件加的那一行**图标和文字都和原生项对不齐**。

用 asar 读到宿主自己的菜单项样式（`._item_1p5el_105`，`dsh-web-frontend`）：

```css
display:flex; align-items:center; gap:6px; width:100%;
min-height:34px; padding:6px 8px; border-radius:var(--dsw-radius-md);
font-size:13px; line-height:20px
```

我们写的是 `gap:8px; padding:7px 10px`，且没有 `min-height` 与 `line-height`——所以那一行整体向右偏约 2px、
文字被推右约 6px、行高也与邻居不同。现在逐项对齐；`font:inherit` 换成显式的
`font-family:inherit; font-size:13px; line-height:20px`，避免简写把行高一起重置。

### 图标重量也改了

原来的 `split` 图标是两个**近似实心**的窄矩形（3.4px 宽的框配 1.4px 描边，中间几乎填满），
在一排描边图标里显得又重又黑。改成**一个外框 + 中间分隔线**：

```
M2.6 3.4h10.8v9.2H2.6zM8 3.4v9.2
```

同样的 1.4px 描边下，视觉重量与宿主的复制、文件夹、归档图标一致。侧栏面板图标同源，一并变轻。

### 验证

- 新增构建守卫：`.mv-menu-row` 必须声明 `gap:6px`、`padding:6px 8px`、`min-height:34px`、
  `line-height:20px`，并在注释里写明数值来自宿主哪条规则——**靠记忆对齐的事以后由构建拦住**。
- 变异验证四项全部失败（回到 8px gap、padding 回到 7×10、删掉 min-height、删掉 line-height）；
  第一版变异有两项"打偏"（全局替换命中了别的规则），改成**只在 `.mv-menu-row` 规则体内替换**后才真正咬住。
- 测试 86/86、`check.mjs` 通过。

### 未验证

真实宿主里的视觉效果要等下次重启加载 0.1.84 才能确认；数值是从宿主样式表读出来的，不是估的。



## 0.1.83 — 2026-11-11

### 核对：把剩下的宿主契约也验了

继续用 asar 读取宿主源码，逐条核对插件依赖的接口：

| 契约 | 结论 |
|---|---|
| 会话列表行 `title` / `blank` / `updatedAt` / `parentId` / `retainedBy.mainView` | **全部存在**，与用法一致 |
| `workspaces.list.getSnapshot()` = `{ items, pinnedSessionIds, archivedSessionIds }` | **一致**，归档检测的假设正确 |
| `retainedBy.mainView` 是"是否主视图"的计数 | **一致**，宿主自己也用 `(retainedBy.mainView ?? 0) > 0` |

**好消息是这几条假设都对**——但它们此前只是假设，现在有据可查。

### 一处稳健性收紧

`archivedSessionIds` 是随快照一起到达的，**第一帧之前可能不存在**。原实现直接 `.includes(...)`，
靠 catch 兜底；现在显式用 `Array.isArray(...)`，"未知"就当作"未归档"。新增断言：快照里没有归档列表时，
初始填充仍能正常工作。

### 文档

`docs/DESIGN.md` 新增「Contracts verified against host source」表，记录每条契约的来源文件与形状，
以及两条推论（归档字段可能缺省；`parentId`/`updatedAt` 若被改名，选择器会静默变平而不是报错）。



## 0.1.82 — 2026-11-11

### 核对：注意力规则用的状态契约，终于不是我的猜测

这是本项目最大的潜在风险——`useSessionStatus` 给的字段名一直是我按记忆写的，如果宿主用的是别的名字，
那么**注意力永不触发**，而假宿主（我写的）会一路绿灯。

这次直接解析 `app.asar`（Electron 归档，用 8 字节头 + pickle 尺寸即可读出 JSON 索引），取出宿主
`@deepseek-ai/dsh-client-ui-session/lib/client.js`，读到了它的 `publishStatus`：

```js
next.set(id, {
  running: this.running.get(id),                     // boolean | undefined
  pendingInteraction: this.pendingSnapshot.get(id),  // 交互对象 | undefined
  completionUnread: this.completionUnread.has(id)    // boolean
})
```

**契约与实现一致**，并由此确认三点：

1. `pendingInteraction` 是**对象**不是标志位——用真值判断是对的；
2. 等待中的会话**同时也在运行**——所以 `waiting` 必须先于 `running` 判定；
3. 宿主已把**主视图**排除在 `completionUnread` 之外（`!this.isMain(...)`），因此原生视图正在看的对话不会被报成"有新结果"。

### 顺带收紧一处

原实现用 `pendingInteraction !== undefined` 判断等待，**`null` 会被误判成"等待中"**。宿主目前不会发 `null`，
但把两种空值都排除更稳。

### 验证

- 测试 84 → 85：按宿主真实形状写断言（`running: undefined`、交互对象、`null`、空对象）。
- `docs/DESIGN.md` 新增「Session status contract」一节，记录契约来源与三条推论——**让 fixture 不再是自我复述**。



## 0.1.81 — 2026-11-11

### 修复：一次网络抖动会让更新检查静默一整天

`mvUpdateCheck` 在**失败**时也把 `checkedAt` 设成当前时间，而闸门是先看「距上次检查是否满 24h」：

```
失败于 t=0 → checkedAt=0, nextAt=1h
t=1h     → now-checkedAt = 1h < 24h → 直接 return
```

于是**退避形同虚设**：1h/2h/4h…12h 的调度从未生效，任何一次失败（比如开机时离线几秒）就等于当天不再检查更新。

现在 `checkedAt` 只在**成功**时推进，退避窗口独立生效。两段逻辑抽成纯函数 `mvUpdateDue` / `mvBackoffDelay` 放进 `model.ts`。

### 顺带修掉一处不诚实的提示

host 离线时，原代码因为拿不到 market capabilities 就报 **`unsupported`**（"此版本不支持自动更新"）——把网络问题说成了能力问题。现在只有**服务答复了但协议不对**才算 `unsupported`；**根本没答上来**算 `error`，并带上真实原因。

### 验证

- 测试 80 → 84：退避序列（1/2/4/8/12/12h 与封顶）、闸门的严格合取、以及一条**走真实 bundle 的集成断言**——用拒绝连接的 `fetch` 触发检查，断言 `checkedAt` 不变、`nextAt` 落在 1 小时而不是 24 小时。
- 变异验证五项全部失败，含"失败时又写 checkedAt"这一**原 bug 形态**。
- 为此把更新状态与检查入口挂到 `__mvDebug`（环回专用），并让假宿主同时替换 `window.fetch` 与 `globalThis.fetch`——bundle 里是裸调用，只换 window 会真的联网。

### 我的失误

集成测试第一次跑出 `idle`，因为我只替换了 `window.fetch`，而 bundle 调用的是全局 `fetch`，它真的联网并拿到了"已是最新"。第二次跑出 `unsupported`，才顺藤摸到上面那条不诚实的提示。



## 0.1.80 — 2026-11-11

### 修复：版本比较丢掉了预发布段

`mvVersionGt` 把版本按 `-` 切开只看数字部分，于是 **`0.1.80` 与 `0.1.80-rc.1` 被判定相等**：

- 装了 rc 的用户**永远不会被告知正式版已发布**；
- 反过来，正式版用户也不会被误提示降级（这条原本是对的）。

现在按 semver 规则比较预发布段：无预发布者更高；标识逐段比较，数字按数值、字母数字按字典序且**数字低于字母数字**；前置标识更多者更高；构建元数据忽略。

### 顺带的结构调整

三个纯函数（`mvVersionParts` / `mvComparePre` / `mvVersionGt`）从 `update.ts` 移到 `model.ts`——它们不依赖任何全局量，放在纯代数层才能直接在 Node 里测试。

### 验证

- 新增 `test/version.test.mjs`（测试 77 → 80）：符合 semver 的排序表（含 `rc.10 > rc.9`、`alpha > 1`、`rc.1.1 > rc.1`、构建元数据忽略、垃圾输入）＋400 组随机三元组的严格序性质（自反不成立、反对称、传递）＋200 组「预发布永不超过自身正式版」。
- 变异验证四项全部失败：预发布重新被忽略（原 bug）、数字与字母数字颠倒、更长列表被判更低、正式版不再压过预发布。
- 渲染 fuzz 复跑零违规。

### 我自己写错两次的期望值

排序表初稿把「更长前置列表」和「数字 vs 字母数字」两条**写反了**，两次都是测试失败了才发现。semver 的这两条规则反直觉，值得记住。

### 说明

- 真实宿主验证仍等重启（7.3）。



## 0.1.79 — 2026-11-11

### 修复：`ResizeObserver` 循环警告（悬了半个多月的补丁）

宽窄切换曾在控制台报 `ResizeObserver loop completed with undelivered notifications.`——不崩溃，但看起来像出错。这个补丁从 `.dev/pending/` 一直没发，因为它从未在运行中的应用里验证过。

两处改动：

1. **把状态提交推迟到下一帧**：在 observer 回调里直接 `setState` 会让折叠与测量落在同一次 resize pass 里，浏览器据此报循环；推迟后测量与更新分属不同 pass，并用「上次值」守卫避免 resize 风暴排队。
2. **初值改为「未知」而不是「首次测量」**：组件默认按宽舞台挂载，若挂载时本就是窄的，用测量值做初值会让**第一次纠正变成 no-op**。

### 验证

- 本地：77/77 测试通过；窄窗测试改为等待一帧（这正是新语义），并补上 `requestAnimationFrame` 的全局暴露（bundle 调用的是裸函数，不是 `window.requestAnimationFrame`）。
- 两条 fuzz 复跑：状态机 25×200 步、渲染 20×150 状态，零违规。
- **真实宿主**：待确认（`docs/VERIFY-BY-HAND.md` 7.3）。

### 说明

- 该补丁曾在 UTF-16 下保存，`git apply` 读不了；已转为 UTF-8。



## 0.1.78 — 2026-11-11

### 文档：交接说明

新增 `docs/HANDOVER.md`——一页写清"现在在哪、怎么验证、缺什么"：

- 六条可复跑命令与各自证明什么；
- **哪些结论有证据**（属性测试、水合测试、时序断言、守卫自证、变异自检）；
- **哪些没有证据**（真机渲染、`ResizeObserver` 修复、窄窗像素、宿主快捷键设置页、检索质量、真实需求）；
- 五个我自己踩过的坑（含 PowerShell 编码损坏、变异必须先提交、断言从初始状态就成立等于没证明）。

目的：让恢复成本最低——不论是我几周后回来，还是别人接手。

### 说明

- 运行代码仅版本号变化。VM 仍停在 `Web authentication failed`（R32）。


## 0.1.77 — 2026-11-11

### 用自检框架复查旧变异，抓到一个用户可见的乱码

把 0.1.54–0.1.66 期间的变异脚本重跑到自检框架里，两处报 `SKIP`——不是锚点过期，而是**我第一次发现旧脚本的变异本身有问题**；追查其中一个时发现了真缺陷：

- 状态点提示里的分隔符写成了 **`路`**（U+8DEF）而不是 `·`——之前用脚本写入时出现编码损坏，于是提示会显示「等待你回答 路 Mod+Alt+J」。

已修正；并在 `check.mjs` 增加守卫：**`client.js` 不得包含替换字符 U+FFFD**（解码损坏的通用信号）。

### 同时补上缺失的断言

`the dot forgets the chord` 一开始是 `MISSED`——说明**状态点的快捷键提示没有任何测试**。补断言后（提示必须以 `Mod+Alt+J` 结尾、且读屏名不得包含组合键）变 `BITES`。测试 76 → 77。

### 复查结果

7 个家族、**12 个用例全部 BITES**，零 SKIP、零 NO-OP，源码还原、基线套件通过。

### 说明

- VM 仍停在 `Web authentication failed`（R32）。


## 0.1.76 — 2026-11-11

### 变异自检：假证据现在会被拒绝

变异验证自己骗过人三次：锚点没匹配（什么都没改）、替换**语义等价**、恢复源码后**没重建**。前两次我都一度把结果当成证据。

新增 `.dev/vm/mutation.py`，每个用例强制三道自检：

| 自检 | 判据 | 失败标识 |
|---|---|---|
| 变异真的应用 | 替换后文本必须不同 | `NO-OP` / `SKIP` |
| 变异真的影响产物 | 重建后 `client.js` 的 SHA-256 必须变 | `NO-OP`（字节相同 ⇒ 行为不可能不同） |
| 环境干净 | 每例前后重建、结束校验源码一致、再跑基线套件 | `sources restored` / `baseline suite` |

新增两条命令：

- `npm run prove:recent`：代数 4 + 水合 3 + 合并规则 4 = **11 个用例全部 BITES**，零 NO-OP、零 SKIP。
- `npm run prove:selftest`：喂给它三种**假证据**（只改注释、锚点不存在、替换前后相同），输出 `NO-OP ×2`、`SKIP ×1`、`runner rejected the fake evidence: True`。

文档新增 `docs/RELEASE_ACCEPTANCE.md` §1.10。

### 说明

- 运行代码仅版本号变化。VM 仍停在 `Web authentication failed`（R32）。


## 0.1.75 — 2026-11-11

### 水合路径的属性测试，又抓到三个缺陷

新增 `test/hydrate.property.test.mjs`：把随机文档（含手改/损坏的形态）写进 `localStorage` 后启动真实 bundle，断言最终状态**一定是界面画得出来的**——合法布局、焦点指向真实格、`preset` 与所画形状一致、视图库有界且 id 唯一、`currentViewId` 真实存在。测试 72 → 76。

| 缺陷 | 后果 |
|---|---|
| `mvSanitizeView` 水合时**丢掉 `customName`** | 重载后所有布局都成了"自动命名"，0.1.67/0.1.73 建立的**"手写名字不被淘汰"规则跨会话失效** |
| 水合后**视图 id 可能重复** | 重命名/删除按 id 寻址，重复 id 会一次改掉或删掉两套布局 |
| `preset` 直接信任存档 | 存档写 `99` 时状态描述的是一张并不存在的形状 |

三处修法：保留 `customName`、水合时给重复 id 换唯一值、`preset` 以**实际格数**为准（超出 2..4 或与布局不符时回落）。

### 验证

- 变异验证三项全部失败：抹掉 `customName`、跳过唯一化、放行任意 `preset`。
- 另有一条"损坏/外来文档"用例集（非 JSON、空数组、单格布局、`views` 不是数组等 10 种）全部安全回落到默认布局。

### 我的失误（两次）

①稳定性测试重载时直接复用内部 state——它**没有 `version` 字段**，加载器按设计拒绝，于是"不稳定"是我的测试假阳性；②一条变异写成空操作（`id: index === 0 ? view.id : view.id`），差点当成证据，复查后改成真正绕过唯一化。

### 说明

- VM 仍停在 `Web authentication failed`（R32）；真机验证未做。


## 0.1.74 — 2026-11-11

### 属性测试扩到布局代数，一轮抓到三个真缺陷

新增 `test/algebra.property.test.mjs`：10 组属性、固定种子，输入是**随机生成且刻意含垃圾的树**（重复 id、越界比例、1–6 格），测试 61 → 72。

| 缺陷 | 后果 | 修法 |
|---|---|---|
| `mvNormalizeIds` 生成新 id 后**没记入 seen** | 连续两个重复项拿到**同一个新 id**，于是"删一格"会删掉两格、按 id 的操作全部错位 | 新 id 记录并避让；`mvRemoveLeaf` 递归下沉为内部函数 |
| `mvSanitize` 不清理**重复会话** | 手工改过的存档能让两个格显示同一个对话，破坏"一格一会话"这条全局不变量 | 在信任边界去重：保留阅读序第一个，其余置空 |
| `mvRemoveLeaf` 能把分屏删到 **1 格** | 最小两格只写在 store，"代数层"仍可表达非法状态 | 在代数层加地板（只在根检查，递归仍能正常塌缩） |

三处都只在**损坏或被手工改过的存档**里才会走到——正常操作序列（12,000 步状态 fuzz、6,250 状态渲染 fuzz、60 条示例测试）都碰不到。属性测试不关心"怎么进来的"，只关心"函数对任意输入是否守住承诺"。

### 验证

- 变异验证四项全部失败：新 id 不记录（原 bug）、sanitize 保留重复会话、地板守卫消失、地板下沉到递归（原 bug 形态）。
- 既有示例测试「删到最后一格返回 null」随之改为「拒绝并原样返回」——把不变量收进代数层，而不是每个调用方各自检查。

### 说明

- VM 仍停在 `Web authentication failed`（R32）；本轮未在真机验证。


## 0.1.73 — 2026-11-11

### 属性测试抓到一个真缺陷：容量差大于 1 时会连带丢掉命名布局

0.1.67 的淘汰规则承诺"手写名字不会被静默删除"。示例测试覆盖的是"库里多出一套"这一种情形，因此没发现：**当容量超出不止一套时**，旧实现先删一个未命名条目、再 `slice(0, cap)`——**尾部的手写命名条目会被一起切掉**。

正常使用只会一次多出一套，所以这条路径要靠手工改过的存档才会走到；但契约写着"不删名字"，实现却没有做到。

### 改法

不再"先删一个再截断"，而是**按优先级重建**：新条目能否进位，取决于"不让任何命名条目出局"是否成立；成立就保留新条目 + 全部命名 + 未命名补位，不成立就只保留命名（新条目不入库）。

### 新增：属性测试（测试 59 → 61）

对两个新助手各跑 **400 组随机输入**（固定种子，可复现）：

- `mvMergeSearchRows`：不超过上限、无重复、标题匹配保持顺序、未知会话的命中被丢弃、每行都有标题；
- `mvTrimViews`：不超过上限、无重复、短库不动、新条目不进位时不被保存、**被淘汰的条目要么未命名要么就是被拒绝的新条目**。

变异验证五项全部失败：新条目优先于名字、淘汰忽略上限、未命名排在命名之前、接受未知命中、标题行被命中重复。

### 说明

- 未在 VM 验证：VM 仍停在 `Web authentication failed`（R32）。


## 0.1.72 — 2026-11-11

### 窄窗分支第一次有了行为测试

窄窗（单格 + 切换器）此前**完全没有测试**：宽度由 `ResizeObserver` 观察元素决定，而假宿主既没有 `ResizeObserver`，也从不给 `ref` 赋值——那段 effect 直接早退，分支永不执行。

本轮给测试夹具补了两样：

- **可控的 ResizeObserver**：`host.resize({ width, height })` 设定尺寸并触发回调；
- **ref 模拟**：带 `ref` 的元素会拿到一个可测量的假节点，于是"观察自己宽度"的 effect 真正跑起来。

新增测试（共 59）：宽窗三格无切换器 → 缩到 700px 只剩一格、**切换器仍列出全部三格且各自带状态点** → 点第一格切过去 → 放宽后三格复原。

### 验证

- 变异验证四项全部失败：永不进入窄窗、切换器漏掉其他格、芯片不带状态、点击不改变显示的格。

### 我的失误（两次）

① 断言用了 `mv-chip-pane` 这个不存在的类名（实际芯片与形状按钮共用 `mv-chip`，需按 `.mv-strip` 容器限定）；② 点击断言选中的是**本来就显示**的那一格——焦点在最后绑定的格上，于是"点击无效果"的变异也能通过。改成点另一格后才咬住。**测试若从初始状态就成立，它什么也没证明。**

### 说明

- 运行代码未改。VM 仍停在 `Web authentication failed`（R32）；真实像素下的窄窗观感仍需真机（R34 由"无测试"降级为"结构已测、像素未测"）。


## 0.1.71 — 2026-11-11

### 文档：把新能力写进用户看得见的地方

0.1.62–0.1.70 增加的四个能力此前只在 CHANGELOG 里，**README 的用户没写到**——装之前读不到，等于不存在。

- 两版 README 的「使用」表：绑定空格一行补上**按内容检索**（≥2 字、命中带片段）；新增「换掉某一格的对话」一行，并说明这是两格分屏里**唯一**的换对话路径。
- `docs/VERIFY-BY-HAND.md`：新增 1.7 换对话、1.8 内容检索、1.9 Escape 还原（清单 44 → 47 条）。
- `docs/STATE-OF-PLAY.md`：补 0.1.60–0.1.70 的增量表（能力/修复/验证各几条），并记下这段期间假宿主修掉的三处结构缺陷。

### 说明

- 运行代码仅版本号变化。VM 仍停在 `Web authentication failed`（R32）。


## 0.1.70 — 2026-11-11

### 新能力：就地换掉某一格的对话

发现一个真实缺口：**两格分屏里无法换对话**。清空按钮在 ≤2 格时隐藏（删格会破坏"最少两格"），而侧栏投放只会**加一格**——于是"把右边那个换成别的"这件事，之前没有任何路径可走。

格头新增一个换对话按钮（⇄，读屏名「换一个对话」）：点开后该格变成选择器（可搜索、可按**内容**检索），选中即**原地绑定**、选择器关闭；`Escape` 取消失败即还原。分屏格数不变。

三种情形共用同一条绑定规则：

| 情形 | 结果 |
|---|---|
| 选一个当前没在分屏里的会话 | 该格换成它，其他格不动 |
| 选一个**已在其他格**的会话 | 它从原格**移走**（与拖拽一致） |
| 按 `Escape` | 什么都不变 |

### 验证

- 测试 56 → 58：两格换对话（不增长、不动另一格、选后关闭）与 Escape 取消（不重绑）。
- 变异验证四项全部失败：按钮不生效、选择器不出现、选后不关闭、Escape 不取消。

### 我的失误

首次脚本把新图标写进了 `stage.ts`，而图标表在 `chrome.ts`——脚本在写入前就中止了，等于什么都没改，我却差点以为已生效。改成两文件分别写入后一次通过。

### 说明

- 未在 VM 验证：VM 仍停在 `Web authentication failed`（R32）。真实宿主的图标观感与点击手感需真机确认。


## 0.1.69 — 2026-11-11

### 测试：把内容检索的异步时序钉死

新能力最容易坏在时序上，所以补了四条行为断言（共 56 条测试）：

| 断言 | 为什么 |
|---|---|
| 一个防抖窗口内多次输入只请求**最后一次** | 否则每个字符一次宿主往返 |
| **过时回答不能赢**：先发 `ab`、被 `abcd` 取代、再迟答 `ab` → 屏上仍是 `abcd` 的结果 | 网络乱序是常态 |
| 被取代的请求收到 **abort** | 省一次无用的 Host 计算 |
| 索引失败时**退回标题过滤**，且状态不会卡在「正在检索」 | 降级要静默且可继续用 |
| 新回答**为空时必须清掉旧命中** | 否则上一轮的结果会留在屏幕上冒充本轮结果 |

### 顺带修掉假宿主的第三处缺陷

上一轮修了 effect 的"从不执行"，这轮发现**收集了 cleanup 却从不调用**——所以旧防抖定时器还在跑、旧请求从未真正中止。现在按 React 语义：同一 hook 键的 effect 先跑上一次的 cleanup。新增 `harness.unmount()` 便于确定性地卸载。

### 我这轮的失误（两次）

① 变异验证第一版有三条 MISSED——因为测试里"过时回答"根本没发生（防抖把旧请求合并掉了）、"卡在检索中"没断言到；是测试太弱，不是代码太强。② 其中一条变异（`query: text` → `query: query`）**语义等价**，永远不可能失败——我把一条无意义变异当成了证据，复查后换成"空回答保留旧命中"。

### 说明

- 运行代码仅版本号变化。VM 仍停在 `Web authentication failed`（R32）；本地 profile 已从 0.1.66 补到 0.1.68，本轮升级到 0.1.69。


## 0.1.68 — 2026-11-11

### 新能力：在分屏里按**内容**找对话

标题记不住的问题，宿主已经能回答：`ctx.sessions.search(query, signal)` 检索消息内容索引。选择器现在会用它——

- 输入 **2 个字符以上**才请求宿主（单字仍只在本地按标题过滤，不值一次往返）；
- **160ms 防抖**，新输入会 `abort` 上一次请求，过时结果不会覆盖新结果；
- 标题匹配**永远排在前面**并保持原顺序；内容命中随后补充，带**片段**（灰色小字，过长省略）；
- 命中只保留宿主仍列出、未归档的会话——点了打不开的条目不该出现；
- 宿主没有该服务或请求失败时**静默退回**本地过滤，选择器行为不退化；
- 检索期间空格显示「正在检索对话内容…」，不会误报「没有匹配的会话」。

### 顺带修掉假宿主的两处结构缺陷（它们一直在掩盖真实问题）

1. **hooks 按渲染序号存**：一旦弹层打开，其后的每个 hook 都错位一格，`query` 拿到布尔值就崩（`true.trim is not a function`）。改为**按组件身份 + 树路径**存。
2. **最后一轮渲染的 effect 从不执行**：防抖定时器、监听器因此从未启动——这正是"组件看起来无视输入"的真因。改为渲染结束后执行该轮 effect。

修完后 `effect` 真的会跑，也暴露出假宿主把 `globalThis` 当 `window` 传（没有 `addEventListener`、没有 `localStorage`）；已改为传入带存储与事件的假 window。

### 验证

- 测试 51 → 53：合并规则（标题优先/去重/丢弃不可用会话/上限）与选择器的异步路径（单字不请求、短语防抖一次、片段渲染）。
- 变异验证四项全部失败：丢弃命中行、保留不可用会话、每次都请求宿主、片段从不渲染。
- 守卫自证 35/35；`check.mjs` 通过。

### 说明

- 未在 VM 验证：VM 仍停在 `Web authentication failed`（R32）。宿主的真实检索结果与性能需真机确认。
- 本地 profile 仍为 0.1.66（`ERR_PNPM_META_FETCH_FAIL`，与包无关，属 R36）。


## 0.1.67 — 2026-11-11

### 第三十天的界面：两处"安静丢东西"

用假宿主实测长期使用下的状态积累，发现两处与本项目此前修过的缺陷同一类型——不崩溃，但悄悄丢：

1. **选择器 240 行上限是静默的**：400 个会话时只渲染 240 行，其后的会话凭空消失。现在末尾出现「还有 60 个会话，输入关键词可继续筛选」；搜索仍在**全量**上过滤（上限最后才应用），被藏起来的照样搜得到。
2. **布局库满 12 套时淘汰最旧的一套**——如果那套是手写命名的，名字无声消失。现在淘汰**先挑未命名**的：只要还有未命名条目，手写命名的全部保留；12 套全部手写命名时**一套都不丢**，新分屏不入库且顶栏不显示布局名（诚实：它确实没保存）。

取舍写在 `docs/DAY-30.md`：宁可少记一条，不可静默删除。

### 验证

- 测试 49 → 51：选择器上限与剩余数、以及淘汰规则的四种情形（未满/混合/命名最旧/全命名）。
- 变异验证三项全部失败：让截断重新变静默、让淘汰忽略名字、让新条目永远幸存；恢复后通过。

### 我的失误

淘汰规则的"全命名"分支第一版写反了——把最旧的一条挤掉而不是放弃新条目，被自己写的断言抓住。

### 说明

- 未在 VM 验证：VM 仍停在 `Web authentication failed`（R32）。更新提示的长期频次与 localStorage 体积未做长期跑测，已写入文档的"还没审到"一节。


## 0.1.66 — 2026-11-11

### 首次运行体验：键盘终于可被发现

用假宿主驱动真实 bundle 走完新用户的四步（无会话 → 两个会话 → 放第一个 → 放第二个），发现**界面上没有任何地方提到键盘**：用户摆好三个对话，却不知道有 `Mod+Alt+J` 等六个命令。这是键盘优先产品的通病——能力都在，入口没有。

修法是把提示挂在**同一动作的控件**上，不新增任何标签：

| 位置 | 提示 |
|---|---|
| 格头 ⤢ | `最大化 · Mod+Alt+M` |
| 格头 ✕ | `清空这一格 · Mod+Alt+W` |
| 状态点 | `等待你回答 · Mod+Alt+J` |
| 侧栏分屏图标（有事时） | 附带 `Mod+Alt+J` |

**读屏名保持干净**（只说动作，不念组合键）：屏幕阅读器用户从宿主「设置 → 快捷键」取键位。为此 `MvIconButton` 新增可选 `hint`，只影响 `title`，不影响 `aria-label`。

未挂提示的两个：`Mod+Alt+[`/`]` 切格与 `Mod+Alt+S` 交换——它们**没有对应的可见控件**，挂到任何地方都是硬凑，暂不做并写进报告。

### 新增

- `docs/FIRST-RUN.md`：四步实际观感、修法、复跑命令与局限说明。
- `.dev/vm/report-first-run.mjs`：可复跑的首次运行报告。
- 测试 +2（共 49）：键帽渲染（`KeyJ`→`J`、`BracketLeft`→`[`、未映射原样传回）＋提示与读屏名分离。

### 说明

- 未在 VM 验证：VM 仍停在 `Web authentication failed`（R32）。宿主「设置 → 快捷键」页的显示需真机确认。


## 0.1.65 — 2026-11-11

### 验证：35 个负向对照，覆盖每一类守卫

`npm run prove:guards` 现在跑 **35 个用例**，每个都制造对应错误并要求构建以**指定信息**失败。实测 **35/35 BITES，0 误判、0 跳过**。

覆盖：清单与元数据（包名/版本格式/许可证/engines 六个版本点/bundle patch/platform/immediately/ESM/files）、产物结构（loader id、inject 导出、注册方式、宿主 apply、patch 行名、样式内联）、网络面（额外端点、原始 XHR、注册表恰好一次、fetch 上限、同源市场 API）、拷贝与文档（缺失键、中英互串、两边同文、locale 标题、engines 漂移、清单版本）、尺寸预算。

### 顺带修掉一个真缺陷

`index.js must export a Host apply` 原先用 `includes('export function apply')`——**`export function applyHost` 也能通过**。已改为带词边界的正则，本轮变异立刻咬住。

### 三个"变异打偏"的教训

loader id 与 inject 导出由 `scripts/build.mjs` **生成**，改源码无效；样式令牌守卫要**删光**全部令牌才触发。打偏不是守卫的错，但不核查就会把"打偏"误报成"守卫有效"——本轮把它们挪到专门的第四组，改成让构建器故意生成错的东西。

### 诚实标注

67 处断言中的 35 处被逐一证明；其余 32 处是同一模式的循环重复（`files` 三个字段、`engines` 多个版本点、样式三条规则）。可以负责地说：**每一类检查都被看到失败过**，而不是"每条断言都单独证明过"。

### 说明

- 发行代码仅版本号变化。VM 仍停在 `Web authentication failed`（R32）。


## 0.1.64 — 2026-11-11

### 验证方法：守卫也要被证明

上一轮的教训是"**没被看到失败过的检查，不能算存在**"（两条双语守卫曾静默通过）。本轮新增 `npm run prove:guards`：对 13 类守卫**各自制造对应的真实错误**，要求构建以**指定信息**失败。

13/13 全部 BITES：包名、许可证、ESM、预发布 engines、`files` 清单、`console.log`、`eval`、`role="menu"`、硬编码色值、注意力规则重复实现、缺失文案键、文档 engines 漂移、清单版本号。

### 诚实标注

`check.mjs` 共 **67 处断言**，本轮证明约 32 处，**其余约 35 处尚未做负向对照**——它们目前只能说明"当前值符合预期"，不能说"错误一定会被抓住"。已写进 `docs/RELEASE_ACCEPTANCE.md` §1.9，下轮继续补。

### 脚本自身的坑

第一次跑出现两例误判（`docs drift`、`checklist version`）：**恢复源码后没有重新构建**，下一个用例读到被污染的 bundle。已修：恢复后立即重建。另有一例是我的期望字符串写错（真实信息是 `must quote the exact engines.dsh range`）。

### 说明

- 发行代码仅版本号变化。VM 仍停在 `Web authentication failed`（R32）。


## 0.1.63 — 2026-11-11

### 新增守卫：双语词典的机械检查

同一个错误我犯了**两次**：把中文串粘进英文字典（`panelAttention`、`pickOnStage`）。diff 里看不出来，只有切到另一种语言的用户会看到。现在两条机械检查：

1. **英文字典的任何值都不得包含汉字**；
2. **同一个键在中英两本里不得是完全相同的文本**（那说明有一边没翻译）。

当前 70 个键两种检查全部通过。

### 这两条守卫自己先坏过两次（值得记）

- 第一次：切片起点用了 `MV_ZH`/`MV_EN` 的**首次出现**，而它们首次出现是在引用处（`{ zh: MV_ZH, en: MV_EN }`），取到的区块几乎为空 —— **守卫静默通过**。
- 第二次：英文切片切到文件末尾，后面的**图标常量**恰好也有 `maximize:` 等键，把字典值覆盖成了 SVG 路径 —— 守卫看的是图标。
- 最终修法：锚定定义处（`MV_ZH = {`）、以字典自身的顶格 `};` 收尾，并加两条自检（条目数 > 10、两典条目数相等），让"提取为空/提取到脏数据"直接失败而不是静默通过。

变异验证：中英互串、两边同文、无意义重复三项全部 BITES；恢复后通过。

### 我的失误

验证脚本一次崩溃后把**中文词典**留在了被污染状态（`maximize: 'Maximize'`），靠 `git diff` 才看到并回滚。这已经是同类第三次（脚本崩溃污染工作树），故本轮把变异脚本改成**只看返回码、不捕获子进程输出**，并在结束时校验文件与基线一致。

### 说明

- 发行代码仅版本号变化（`client.js` 114654 字节）。VM 仍停在 `Web authentication failed`（R32）。


## 0.1.62 — 2026-11-11

### 改进

- **空格选择器标出「已在分屏中」的会话**：此前已在分屏里的会话与未使用的会话在选择器里**长得一模一样**，但点下去的后果不同——前者是**搬移**（原格会空出来），后者是**添加**。同类行为不同却无提示，正是这个插件一直想避免的"安静意外"。现在这类行带一个安静的标签「已在分屏中 / On this split」，**仍然可点**（搬移是合法操作），悬停提示也带同样说明。
- 与之相对：属于**其他**保存布局的会话仍然禁用，并在行内显示归属布局名（这条早已存在，本轮确认其行为并写进测试背景）。

### 验证

- 新增测试：已在本屏的行可点且带标记；未使用的行不带标记。
- 变异验证三项全部失败：标记永不计算、计算但不渲染、所有行都标记；恢复后通过。
- 顺手把 	est/interaction.test.mjs 重构为使用共享的 	est/harness.mjs（此前它自带一份重复的宿主副本，正是两份实现开始漂移的温床）。测试总数 46 → 47。

### 我的失误（本轮）

①英文词典误插了中文（两个插入点用了同一段文案）；②新测试引用了只在共享模块里存在的 makeSessions，而该文件当时仍是旧版自带副本；③重构后宿主默认 3 个会话与测试的 2 个会话不一致。三处都靠失败信息定位。

### 说明

- 未在 VM 验证：VM 仍停在 `Web authentication failed`（R32）。渲染由 harness 覆盖。


## 0.1.61 — 2026-11-11

### 文档：需求证据复审（推翻了我此前的判断）

取 npm 官方逐日下载数据后发现：

- **我们 11-06 之前每天下载为 0**，11-07 起出现的 1538 / 638 / 1182 恰好对应自己的发版与安装动作；那些数字是**发布流水线与本机/VM 安装**，不是用户。
- 同类 `dsh-split-workspace` 连续一个月 **每天 28–58 次**且无尖峰——那才是"有人在用"的形态；`dsh-plugin-workspace-split`、`dsh-call-session` 同理。

因此新增 `docs/POSITIONING.md`：完整数据、判断标准（**单点数字无意义，日曲线形态才有意义**）与三个可选动作（提交市场条目 / 降低首屏门槛 / 扩边界），并明确结论——**工程侧可逐条举证，需求侧不能声称"独一档"**。`docs/STATE-OF-PLAY.md` 增加"需求证据"一节，中英 README 加入入口。

### 为什么值得记一条

前 30 多轮我把精力放在"把东西做对"，却从未核实"有没有人用"。一旦取数就发现：**我先前在对话里说过"我们下载量最高"，那是把自己的 CI 当用户。** 这条错误比任何代码缺陷都更需要记账。

### 说明

- 运行代码未改。VM 仍停在 `Web authentication failed`（R32）。
- 市场条目仍**未提交**（用户此前明确"先别提PR"），本轮只把决策材料备齐。


## 0.1.60 — 2026-11-11

### 文档：状态看板

新增 `docs/STATE-OF-PLAY.md`——面向"要不要用 / 要不要继续投入"的一页判断材料，不是变更日志的复述：

- **一句话**：从"能分屏"到"盯盘专用工具"。
- **新能力 11 项**（版本 + 为什么值得存在），**修掉的缺陷 9 个**（版本 + 类别）。
- **验证矩阵**：纯逻辑 46 条、状态机 fuzz 12,000 步（含 280 次持久化往返）、渲染 fuzz 6,250 状态 / 12 条不变量、交互 harness、场景验收、十余项构建守卫——以及**唯一的空白：真实宿主**。
- **明确未验证的 4 项**，每项给出原因与"怎么验"（指向验证清单的具体编号）。
- 边界、兼容性与 engines 逐条列出的原因。

中英 README 加入入口。

### 我的失误

初稿两处数字是我凭印象写的：持久化往返写成 600 次（实际 300/40×40 = **280**）、守卫写成"12 类"（只是分类数，无人能一眼核验，改为"十余项"）。发版前逐项核对并实测两条 fuzz 确认规模。

### 说明

- 运行代码未改。VM 仍停在 `Web authentication failed`（R32）。


## 0.1.59 — 2026-11-11

### 测试能力：目标场景的端到端验收

新增 `test/scenario.test.mjs`——把产品的**目标场景**（同一窗口盯 3 个自行推进的对话）当作一条验收测试跑完：

1. 用真实的投放路径把 3 个会话放进 3 格 → 断言布局、并断言工作集被自动记成一套保存布局。
2. 造出「1 格在等你回答、1 格完成未读、1 格正在运行」。
3. **侧栏徽标计数 = 2**（运行中不计入）。
4. 舞台三格各自报出 `waiting` / `unread` / `running`；三格的状态点都可点击（点击聚焦），但只有两个计入"需要你"。
5. `Mod+Alt+J` 命令解析为 `handled`，跳转落在需要用户的格上，**绝不落在运行中的格**。
6. 重命名该布局 → 应用 → 顶栏显示「盯盘 A 组」。
7. 归档其中一个会话 → 该格清空、其余位置不动。

测试总数 45 → 46。`test/harness.mjs` 抽出共享夹具，避免第三份宿主副本各自漂移。

### 验证

- 变异验证：让注意力重新计入运行中 → 失败；让归档不清空 → 失败；恢复后通过。

### 我的失误（本轮，四次）

①文件头误写成 Python 三引号（`"""`）导致语法错误；②`harness.mjs` 引用 bundle 的路径少一级；③给舞台传了空状态 Map（真状态只给了图标）；④把内部 state 当持久化负载传（缺 `version` 字段被水合拒绝，退回 2 格）。四处都靠回读失败信息定位。

### 说明

- 运行代码未改。VM 仍停在 `Web authentication failed`（R32）。


## 0.1.58 — 2026-11-11

### 文档：真机验证清单

新增 `docs/VERIFY-BY-HAND.md`——**44 条**逐项可执行的确认清单，覆盖 0.1.29 – 0.1.58 期间全部改动：侧栏投放、注意力与徽标、键盘（含分割线）、保存布局（命名/应用/删除/自愈）、边界行为（两格下限、空窗不最大化、缩格保住正在看的）、深色模式、窄窗切换器，以及唯一一项"修了但没能验证"的 ResizeObserver 修复。

每条都写了**操作 + 预期**；文末给出"发现问题请记录三件事"（操作序列 / 预期与实际 / 控制台报错），这样一条反馈就能直接定位。

中英 README 均加入该清单入口。

### 新增守卫

`docs/VERIFY-BY-HAND.md` 必须写明**当前版本号**——否则每次发版它都会静默过时，指向一个已经装不到的构建。守卫上线即抓到本次不一致（清单先写了 0.1.58，而当时清单文件仍是 0.1.57）。

### 说明

- 运行代码未改。VM 仍停在 `Web authentication failed`（R32）。


## 0.1.57 — 2026-11-11

### 测试能力：空窗格选择器与更新对话框

用上一轮的有状态 harness 覆盖另外两个交互面（共 45 条测试）：

- **空窗格选择器**：两个空格各自独立；输入过滤只影响所在的选择器；无匹配时用「没有匹配」文案（不是首次运行文案）；清空后点一行 → **只绑定一个格**，该格随即不再显示选择器。
- **更新对话框**：按钮声明 `aria-haspopup="dialog"`；一次点击只开一个对话框；对话框带 `aria-modal="true"`。

### 验证

- 变异验证三项全部失败：应用布局后不关弹层、选择器永不绑定、选择器忽略搜索词；恢复后通过。（第一项正是上一轮因文本不符被跳过的那条，本轮补上。）

### 我的失误（本轮）

断言"每个可选会话都被列出"时忽略了**两个空格各有一个选择器**——总数是 4 不是 2；过滤后同理。改为**按选择器作用域统计**后通过。这已经是同类第 N 次：测试断言没有考虑真实布局的重复结构。

### 说明

- 运行代码未改。未在 VM 验证：VM 仍停在 `Web authentication failed`（R32）。


## 0.1.56 — 2026-11-11

### 测试能力：交互面终于可测

此前 Views 弹层、重命名输入框、更新对话框这类"点了才出现"的界面**完全无法被测试**——假宿主的 hooks 不保存状态，所以 `useState(false)` 之后的内容永远不会渲染。这属于已知盲区（R35）。

本轮给测试环境加了一个**有状态的迷你 hooks 运行时**：`useState`/`useReducer`/`useRef` 真实保存状态，setter 标记脏并触发重渲染循环，`useEffect` 在每次提交后执行。于是"点击 → 重渲染 → 断言"这条链路可以在测试里跑通。

新增两条交互测试（共 43 条）：

- **打开 Views 弹层 → 应用一条布局 → 弹层关闭**，并断言顶栏随之显示该布局名。
- **重命名一条布局**：点 ✎ → 出现输入框 → 改值 → 回车提交 → 状态里存入自定义名、输入框消失。

### 验证

- 变异验证：把"点击切换"改成空函数 → 失败；让"回车提交"不写入 → 失败；恢复后通过。
- `npm test` 现在包含 `test/interaction.test.mjs`。

### 我的失误（本轮）

①类名匹配写成完全相等，而 `mv-icon mv-views-toggle` 是两个类；②调用 `onClick()` 没传事件对象，而实现里会调 `event.stopPropagation()`——真实点击总有事件。两处都是"测试环境比真实环境更简陋"造成的假失败。

### 说明

- 运行代码未改。未在 VM 验证：VM 仍停在 `Web authentication failed`（R32）。


## 0.1.55 — 2026-11-11

### 修复（可访问性语义）

- **Views 弹层声明了它并不实现的语义**：容器写的是 `role="menu"`，但每一行里有**三个独立动作**（应用、重命名、删除），既不是 `menuitem`，也没有实现菜单的方向键导航。读屏器会宣布"菜单"然后遇到普通按钮，承诺了做不到的交互。现改为 `role="group"` + `aria-label`——它是一个带标签的弹出分组，而不是菜单。
- 保留 `menuitem` 的唯一位置是**侧栏会话行的菜单项**——那里宿主拥有 `role="menu"` 容器与键盘导航，我们只是贡献条目，语义正确。
- 新增两道构建期守卫：①包内不得声明 `role="menu"`（菜单容器由宿主拥有）；②有 `role="dialog"` 就必须有 `aria-modal`（否则读屏器会认为背景仍可交互）。

### 验证

- 变异验证：把弹层改回 `role="menu"` → FAIL；去掉 `aria-modal` → FAIL；恢复后通过。

### 我这轮的失误

变异脚本**在未提交的情况下**跑 `git checkout` 恢复，把本轮修改一起回滚了（`source restored: False` 暴露了它）。已重做修改并**先提交再验证**——这条纪律我自己写过，本轮又破了一次。

### 说明

- 未在 VM 验证：VM 仍停在 `Web authentication failed`（R32）。弹层需要交互才渲染，假宿主触达不到，故以静态守卫 + 代码审读覆盖。


## 0.1.54 — 2026-11-11

### 改进

- **顶栏显示当前所在的保存布局名**：应用一套保存布局后，谱面与弹出层都会关掉，顶栏只剩 `2/3/4` 三个按钮——用户无法一眼知道自己"在哪套布局里"，必须再打开一次 Views 弹层。现在只要当前处于某套保存布局中，顶栏就会在标题后显示它的名字（过长省略、悬停可见全名）；**临时拼出来的分屏不显示**，不引入多余标签。
- 名字来自 `currentViewId` 对应的条目；条目已不存在（悬挂 id）时不渲染空标签。

### 新增测试

- 有当前布局 → 顶栏出现该名；临时分屏 → 不出现；悬挂 `currentViewId` → 不出现空标签。
- 单测 40 → 41。

### 说明

- 未在 VM 验证：VM 仍停在 `Web authentication failed`（R32）。渲染由假宿主覆盖，样式仅走主题令牌（`--dsw-alias-label-secondary`）。


## 0.1.53 — 2026-11-11

### 安全面重新审计 + 守卫

新增功能后再审计一次（不沿用旧结论），结论干净，并把"不需要的能力"变成构建期拒绝：

| 检查 | 实测 |
|---|---|
| `eval(` / `new Function` | 0 |
| `innerHTML` / `outerHTML` / `insertAdjacentHTML` / `document.write` | 0 |
| `XMLHttpRequest` / `WebSocket` | 0 |
| `atob` / `btoa` / `document.cookie` / `postMessage` / `Authorization` | 0 |
| 外部地址 | 仅 `https://registry.npmjs.org/dsh-multiview/latest`（`credentials: omit` + `no-referrer`） |
| 本地存储键 | 仅 `dsh.multiview.v1` 与 `dsh.multiview.update.v1` |

两处需要说明：

- **更新操作确实会 POST**，但目标是**相对路径** `/dsh-market/api/v1/updates`（同源、宿主本地服务），请求体只有 `{"packageName":"dsh-multiview"}`；绝对外部地址会被守卫直接拒绝。
- 守卫覆盖：禁用清单逐项断言、外部地址白名单（只许注册表）、存储键白名单。

### 验证

- 变异验证：注入 `eval()` → FAIL；注入第二个外部域名 → FAIL；读取 `document.cookie` → FAIL；恢复后通过。
- 文档：`docs/RELEASE_ACCEPTANCE.md` 新增 §1.7。

### 说明

- 运行代码未改（`client.js` 仍为 113569 字节）。
- 未在 VM 验证：VM 仍停在 `Web authentication failed`（R32）。


## 0.1.52 — 2026-11-11

### 审计与守卫：发布卫生

对发行产物做了一次静态审计，结论是干净的，并把标准固化进 `npm run check`：

| 检查 | 结果 |
|---|---|
| `console.log` | **0 个**（守卫已加，出现即构建失败） |
| `console.error` | 9 个，全部在 catch 路径且带 `dsh-multiview:` 前缀 |
| `console.warn` | 1 个（默认快捷键被宿主拒绝时的降级提示） |
| `debugger` / `TODO` / `FIXME` / `XXX:` | **0 个**（守卫已加） |
| 调试钩子 | `__mvDebug` 只在环回主机检查后安装（守卫断言这层检查仍在） |
| `files` 字段 | 必须包含 `client.js`、`index.js`、`cordis.patch.yml`（守卫已加） |

另核对 `npm pack --dry-run` 的实际打包内容：19 个文件、无 `.dev/` 泄漏、`docs/images` 与两版 README 均在包内。

### 验证

- 三道新守卫均做变异验证：注入 `console.log`、注入 `debugger`、从 `files` 去掉 `client.js` → 三次全部 FAIL 并给出明确原因；恢复后通过。
- 文档：`docs/RELEASE_ACCEPTANCE.md` 新增 §1.4 说明这些检查与当前实测数字。

### 说明

- 运行代码未改（`client.js` 仍为 113569 字节）。
- 未在 VM 验证：VM 仍停在 `Web authentication failed`（R32）。


## 0.1.51 — 2026-11-11

### 改进

- **首次运行的空提示不再误导游标**：全新用户（一个会话都没有）打开分屏时，空格里写的是「没有匹配的会话」——可他没有在搜索，也没有会话可选。现在分两种情况：无会话时「还没有会话，先在左侧新建一个」；搜索无结果时才说「没有匹配的会话」。

### 文档

- 两版 README 新增「几个边界行为」小节，把 0.1.40–0.1.50 期间确定的五条用户可见规则写清楚：两格是下限、归档即离屏、缩格保住正在看的、最大化要有对话、旧布局会自愈（保存条目不会被静默删除）。

### 新增测试

- 空选择器两种情况分别断言（无会话 → 首次运行文案；有会话 → 直接列出，不出提示）。
- 单测 39 → 40。

### 说明

- 未在 VM 验证：VM 仍停在 `Web authentication failed`（R32）。


## 0.1.50 — 2026-11-11

### 新增守卫：文案键必须真实存在

- 代码里用到的每个文案键（`T('key')` 与命令的 `labelKey`）现在被静态校验必须在 **中英两本词典里都存在**。此前只校验中英**键集一致**，但如果某个键**两本都没有**，两边都一致、检查也会通过——线上就会把标识符原样显示给用户。假宿主测试同样发现不了：它本来就把键名当译文返回。
- 目前 63 个被请求的键全部存在；守卫实测有效（把 `T('maximize')` 改成不存在的键 → 立即以 FAIL 退出）。

### 渲染 fuzz 增加可访问性不变量

- **R11**：每个按钮都必须有可访问名称（`aria-label` 或可见文本）。纯图标按钮若无名称，在辅助技术里等于不存在。
- **R12**：同一格内不得出现两个**同名**控件（否则"点名为 X 的按钮"是歧义的）。
- 结果：25 种子 × 250 状态 = **6,250 个状态，12 条不变量全部通过**。

### 说明

- 运行代码未改（`client.js` 仍为 113397 字节）。
- 未在 VM 验证：VM 仍停在 `Web authentication failed`（R32）。


## 0.1.49 — 2026-11-11

### 验证工具产品化

- 上一轮的**不变量 fuzz** 现在作为可复用命令交付：`npm run fuzz`（状态机）与 `npm run fuzz:render`（渲染层）。两者都驱动**真实发行 bundle**，不做复刻。
- 渲染层 fuzz 检查 10 条不变量：不抛错、可见格数与最大化一致、格 id 唯一且属于布局、空格不出现 ⤢、✕ 的出现条件、↗ 仅限已绑定格、分割线数 = 可见格数 - 1、每格恰好一个格头与一个非空标题、空格必有选择器。
- `docs/RELEASE_ACCEPTANCE.md` 新增 §1.5，写明两条 fuzz 的规模、检查项，并**明确标注窄窗分支无法用假宿主触达**（由 `ResizeObserver` 回调设置），仍靠真机覆盖——不把已知缺口藏起来。

### 实跑结果

- 状态机：40 种子 × 300 步 = **12,000 步**，零违规。
- 渲染层：25 种子 × 250 状态 = **6,250 个状态**，10 条不变量全通过。
- 上一版报名"空窗格可最大化 / 清空最大化格不撤销"两个缺陷即由这套工具发现。

### 说明

- 本轮**未改动运行代码**（`client.js` 与 0.1.48 字节相同：113397）。
- 未在 VM 验证：VM 仍停在 `Web authentication failed`（R32）。


## 0.1.48 — 2026-11-11

### 修复（由**不变量 fuzz** 系统性发现）

- **空窗格可以被最大化**：把空的格的 ⤢ 按下去，整个舞台只剩一个全屏的会话选择器，其他对话全部被藏起来——与分屏的目的正好相反。现在空窗格不提供最大化（按钮不渲染，存储层也拒绝，键盘路径同样被挡住）。
- **清空最大化格时未撤销最大化**：`mvRemovePane` 对"已绑定格"走的是清空分支（不是移除），该分支绕过了 0.1.47 在 `mvBind` 里加的判定，于是最大化格被清空后 `maximized` 仍指着它。

### 新增：不变量 fuzz（`.dev/vm/fuzz-invariants.mjs`）

此前八轮都是"随机撞"，每轮恰好撞到一个。这轮改为系统化：列出状态字段 × 全部入口，随机序列长跑，**每一步**检查 8 条不变量（格数/唯一 id、焦点有效、最大化仅指向有会话的格、`preset` 一致、`currentViewId` 存在、每条保存布局合法、会话不重复、比例在带内），并每 40 步做一次**持久化往返**校验。

- 首轮即抓出上面两个缺陷（修复前 20 种子 × 200 步在第 0~137 步反复失败）。
- 修复后：**60 种子 × 400 步（24,000 步）零违规**，含 600 次持久化往返。

### 新增测试

- 空窗格不可最大化（含键盘路径）；绑定格可最大化；清空最大化格撤销声明。
- 渲染层：3 格（含 1 空格）时只有 2 个 ⤢、3 个 ✕。
- 单测 37 → 39。

### 说明

- 未在 VM 验证：VM 仍停在 `Web authentication failed`（R32）。fuzz 与测试均驱动真实发行 bundle。


## 0.1.47 — 2026-11-11

### 修复

- **把最大化格里的会话移到别处后，窗口仍停在那个空格上**：`mvBind` 只在"绑定的正是最大化那一格"时清掉 `maximized`；但绑定还会**清空另一个持有该会话的格**——如果那正是最大化格，它的内容就消失了，而 `maximized` 仍指着它：用户看到的是一个空的最大化窗口，真正在看的那段对话被藏在不会渲染的格里。
  现在规则统一为：**最大化只在它的格仍持有同一个会话时成立**，内容变化即撤销。不相关的格被绑定时不受影响（用户还在看它）。

### 新增测试

- 清空最大化格 → 撤销；移走其中的会话 → 撤销；绑定无关的格 → **保留**；切到另一套布局 → 撤销。
- 单测 36 → 37。

### 说明

- 未在 VM 验证：VM 仍停在 `Web authentication failed`（R32）。由真 bundle 探针与集成测试覆盖。


## 0.1.46 — 2026-11-11

### 修复

- **两格分屏能被删成单格**：`mvRemovePane` 的下限守卫写成 `<= 1`，于是 2 格分屏里删掉那个空格会留下 **1 格**——而 2..4 是整套产品的不变量（预置形状、`2/3/4` 按钮、保存布局的键都依赖它）。单格状态下没有分割线、没有高亮的格数按钮，键盘命令也失去意义。现守卫为 `<= 2`。
- **无有效动作的 ✕ 不再显示**：在 2 格分屏里，空格子的 ✕ 什么也做不了（清空对空格无意义、移除会破坏下限），现在直接不渲染这个按钮，而不是给一个点了没反应的控件。

### 新增测试

- 2 格删空格 → 仍为 2 格；3 格删空格 → 变 2 格；已绑定格的 ✕ 是清空而非移除（形状不变）。
- **渲染层**：2 格（含空格）时只有 1 个 ✕；3 格时 3 个 ✕ 都在。
- 单测 34 → 36。

### 说明

- 未在 VM 验证：VM 仍停在 `Web authentication failed`（R32）。本轮由真 bundle 集成测试 + 假宿主渲染覆盖。
- 我这轮又栽在测试自身：渲染用例里重复引导了一次 bundle，导致渲染的是另一套固定布局。已改为"同一次引导、同一份 context"。


## 0.1.45 — 2026-11-11

### 改进

- **缩减格数时保住你正在看的那一格**：原来按位置保留前 N 个会话，于是从 4 格缩到 2 格时，如果正在看第 4 格，被丢掉的恰恰是它——留住的三个你都没在看。现在被聚焦的那一格优先占第一个座位，其余按阅读顺序补齐；扩充格数时位置完全不变。

### 新增测试

- 4 格聚焦第 4 格 → 缩到 2 格：被看的会话仍在（且在第一格）。
- 聚焦在存活范围内 → 顺序不变。
- 缩到 3 格同样保住被看的会话。
- 扩充格数：每个会话位置不动，新格为空。
- 不传焦点时仍按原位置规则（调用方保持简单）。
- 单测 33 → 34。

### 说明

- 未在 VM 验证：VM 仍停在 `Web authentication failed`（R32）。由模型单测与真 bundle 探针双重覆盖，变异验证随后执行。


## 0.1.44 — 2026-11-11

### 修复

- **切到更小的已保存布局会让整个分屏失去键盘**：从 4 格切到一套 2 格的已保存布局时，`focused` 仍是 `p4`——而新形状只有 `p1`/`p2`。焦点指向不存在的窗格意味着没有格子处于聚焦态，`Mod+Alt+[`、`Mod+Alt+S`、`Mod+Alt+W` 等命令全部落空，只能靠鼠标点一下才能恢复。现在会修复焦点：旧焦点仍存在就保留，否则聚焦**持有该会话的窗格**，再否则第一格。
- **对已在舞台上的会话调用"打开"毫无反应**：原实现遇到"这个会话已经在分屏里"就直接返回，焦点不动。现在会把焦点移到它所在的窗格。

### 新增测试

- 4 格聚焦 p4 → 切到 2 格已保存布局 → 焦点必须有效且落在持有该会话的格上。
- 会话已在舞台 → 打开后焦点移到它的格。
- 会话不在任何布局 → 起一套 2 格分屏并放入它。
- 单测 32 → 33。

### 说明

- 未在 VM 验证：VM 仍停在 `Web authentication failed`（R32）。由真 bundle 集成测试覆盖；变异验证随后执行。


## 0.1.43 — 2026-11-11

### 修复

- **应用旧布局会把已删除/已归档的会话绑回窗格**：保存的布局永久记住会话 id，因此一套旧布局可能指向已经不存在的会话。此前直接照单绑定，窗格会去 retain 一个死会话（表现为"当前 DSH 版本不支持"或空窗格）。现在应用时**先剔除失效绑定**（不存在 / 空白 / 已归档），保留窗格位置与形状；宿主列表尚未就绪时不做任何剔除。
- **连带的数据安全问题**：修剪后若只剩 1 个会话（不再满足"值得保存"），原实现会让整条布局记录被静默删除——用户归档了一个会话，整套布局就消失了。现在**保留该条目**（只是不再设为"当前"），并把它原地改写为实际能恢复的形状，死 id 不会永久滞留。

### 新增测试

- 应用含死会话的布局 → 位置保留、只清空那一格、格数不变；条目仍在且已自愈。
- 应用含已归档会话的布局 → 同样清空。
- 列表未就绪时应用 → 不做剔除（没有权威依据就不动）。
- 单测 31 → 32。

### 说明

- 未在 VM 验证：VM 仍停在 `Web authentication failed`（R32）。本轮由真 bundle 集成测试覆盖。


## 0.1.42 — 2026-11-11

### 新增

- **归档的会话会立刻离开分屏**：原来只有挂载时对账一次（且刻意只跑一次，避免与用户刚做的绑定冲突），于是分屏开着时归档某会话，那一格会一直留着它直到下次重载。归档集合是**权威且无延迟**的，因此改为每次列表变化都清理归档项；焦点若落在被清空的格上，会回落到仍存在的格。
- 对账本身补上端到端测试：会话消失、会话被归档、会话是空白（`blank`）三种情况都会清空对应格并**保留位置**；列表未就绪时不清理、就绪后重试；对账是一次性的（不会撤销用户刚做的绑定）。

单测 28 → 31。

### 验证

- 变异验证：忽略归档 → 失败；焦点留在被清空的格上 → 失败（另见下条说明）。
- **流程改进**：本轮变异脚本崩溃后把源码留在了被破坏状态，我靠读代码才发现。此后规定：**先提交，再做变异验证**，恢复一律用 `git checkout -- <file>`，不再依赖脚本的 finally。


## 0.1.41 — 2026-11-11

### 修复

- **保存的 5 格布局会被清洗成 1 格**：`mvSanitize` 超限时返回左子树；对左深链（`a=p1, b=其余全部`）左子树正好是单个叶子，于是整个分屏塌成一格。这不是理论问题——手改过的 `localStorage`、旧版本写入的形状、或将来放宽过上限的构建都可能产生这种数据。
  现在改为**保留叶子更多的那一侧**（固定保留 `a` 或 `b` 都会在某一种链形下丢掉一切），放不下时退回 2 格预置，绝不留下 1 格。
- **保存的单格布局会被加宽到 2 格**（本产品最小是 2 格），并保留该会话原位置。

### 新增测试：边界穷举（走真实发行 bundle，共 3 条新测试）

- 会话唯一性：把已在别的格里的会话绑到新格 → 只出现一次、落在目标格、原格被清空。
- 几何与规模：比例夹在 `[0.22,0.78]`；格数夹在 `2..4`；移除已绑定格不改形状且只留一个空位；与空格交换移动的是会话而非 null。
- 状态清理：交换/移除会清掉 `maximized`；`neighbour` 双向环绕；布局库上限 12；重命名截断到 60 字。
- **数据清洗**：损坏 JSON 仍能启动；5 格（左深/右深两种）→ 4 格；重复 pane id 重新编号；越界比例夹取；单格加宽到 2 格。

单测总数 26 → 28。

### 验证

- 边界穷举首轮 22/22 通过（修正了我自己两处错误期望：绑定会"移动"会话而非复制）。
- 变异验证：把超限截断改回保留左子树、以及把单格直接返回 → 两条边界测试均失败；恢复后通过。

### 说明

- 未在 VM 验证：VM 仍停在 `Web authentication failed`（R32）。本轮逻辑全部由真实 bundle 的集成测试覆盖。


## 0.1.40 — 2026-11-11

### 修复

- **删除当前所在的布局删不掉**：Views 里删掉你正在用的那一套，条目会立刻被重新捕获回来——因为布局仍有两个会话，"值得保存"，于是同步逻辑视为新编排。用户看到的是"点了 ✕ 没反应"。现在删除当前条目会抑制**一次**捕获，删除立刻生效；之后的布局改动仍会正常捕获（不是永久关闭）。

### 新增测试：布局库端到端（走真实 bundle）

调试钩子只在 loopback 安装，而启动测试的假宿主正是 localhost，所以这三条测试驱动的是**发行版真实 store 逻辑**，不是复刻：

- **捕获**：绑定 1 个会话不保存；绑定第 2 个自动捕获，并成为当前条目。
- **就地编辑**：交换两格后条目数不变（对应 0.1.31 的编排签名）。
- **命名**：手写名字在后续改动中保留；留空则回退到自动名并清掉 `customName`。
- **失效**：移除一格后，不再满足"两格以上"，条目被移除、`currentViewId` 清空。
- **删除与复活**：删除后条目消失；改动布局会重新捕获；应用不存在的 id 是空操作。
- **旧档去重**：载入含"同一编排两种排布"的历史数据，只剩一条且**较新者胜出**。

单测总数 23 → 26。

### 验证

- **变异验证**：移除抑制逻辑 → 失败；抑制后永不清除（库变成永久关闭）→ 失败；恢复 → 通过。
- 测试过程中修正了我自己的两处错误断言：①以为重捕获会换新 id，实际 id 由会话有序串生成，加空格子 key 不变；②一处 id 比较写错了方向。

### 说明

- 未在 VM 验证：VM 仍停在 `Web authentication failed`（R32）。本轮逻辑全部由真实 bundle 的集成测试覆盖。


## 0.1.39 — 2026-11-11

### 重构（防止口径漂移）

- **状态分类与注意力规则收敛到一处**：mvSessionState / mvNeedsAttention 移入 model.ts，stage.ts 的 mvDotState 变成它的别名。此前"什么算需要你"散落在四个消费点（格头状态点、窄窗切换器、侧栏徽标、跳转命令），每加一个界面就要重写一次比较——这正是口径漂移的温床，而 0.1.34 刚把口径定成"不含运行中"。
- 单元测试 +1（共 23）：覆盖**优先级**（等待>运行，{pendingInteraction, running} 必须是 waiting）、四种状态映射、以及 mvNeedsAttention 对 running/idle 返回 false。

### 新增守卫（scripts/check.mjs）

- 渲染层不得重新实现注意力规则（出现 === 'waiting' || === 'unread' 即失败）。
- 发行包里不得出现 state-warning- 或 g-layer-4：这两个名字都曾被写错，且**写错的后果是静默回退到别的颜色**，比构建报错更糟。真实令牌是 --dsw-alias-state-warn-primary（经 Inspect Provider 确认）。

### 验证

- 两组守卫均做变异验证：在渲染层复制一份注意力规则 → 失败；把 warn 写成 warning → 失败；恢复 → 通过。
- 状态分类测试同样做变异验证：让 running 重新计入 / 去掉等待优先级 / 把 unread 归为 idle → 三次均失败。

### 说明

- 未在 VM 验证：VM 仍停在 Web authentication failed（R32）。本轮为纯重构 + 测试 + 构建期守卫，行为不变。


## 0.1.38 — 2026-11-11

### 新增

- **侧栏图标带注意力徽标**：只要有一格在等你回答（waiting）或完成未读（unread），侧栏「分屏」图标右上角就出现一个 6px 圆点，ria-label 会说明「有 1 格需要你处理」/「N 格需要你处理」。此前这些信号只存在于面板内部——你不盯着分屏就永远不知道有格子在等你，这与"盯 2–4 个对话"的目标直接冲突。
- 数据来自 sidebar.panellist 插槽自带的 useSessionStatus 标准属性（经 Inspect Provider 确认），与我们自己的布局状态组合；宿主将来不再提供该属性时，图标照常渲染、只是不显示徽标。
- 徽标颜色用 --dsw-alias-state-warn-primary（Inspect Provider 列出的真实令牌名；先写成 state-warning-primary 是错的），外圈用 --dsw-specific-sidebar-fill 与侧栏底色同值。

### 实测 / 验证

- 单元测试 +1（共 22）：有格等待 → 出现徽标且标签含「需要你 / needs you / panelAttention」；无等待 → 无徽标；**只是运行中 → 无徽标**（与注意力口径一致）；宿主不提供钩子 → 仍渲染、无徽标。
- **变异验证**：分别破坏"徽标不渲染 / 把 running 计入 / 标签丢失数量"三种情形，测试三次均失败；恢复后通过。

### 说明

- 未在 VM 验证：VM 仍停在 Web authentication failed（R32）。本功能为纯渲染 + 已核对插槽契约，闭包在启动冒烟测试中。


## 0.1.37 — 2026-11-11

### 修复（文档诚信）

- **docs/DESIGN.md 里有三处不实或过时的断言**，本轮逐条核对后改写：
  1. §7 把 iframe 实现写成 dsh-split-view，把"固定 1–3×3 网格"归给 dsh-split-workspace。按我们自己的评估数据（`.dev/market/eval/capability/matrix.json`，追到源码行）：iframe 路线属于 `ai-eks`，`mhlywxl` 是不限量自动网格。**批评对手时用错材料，比不批评更糟**，已改为只写核实过的强弱项（并明确列出我们弱在哪：格数、格内预览、格内新建、自由拖拽重排）。
  2. 另称某竞品"空位左移是已知缺陷"——评估未核实该说法，已删除，只保留我们自己的设计理由。
  3. 引擎段落仍写着"靠上界 fail-closed 拒绝 `0.2.2-rc.x`"，而那只 0.1.16 的真实回归，早已改为逐条列出并用语义断言守住。
- **新增三道文档漂移守卫**（`scripts/check.mjs`）：`engines.dsh` 必须与 `DESIGN.md`/`RELEASE_ACCEPTANCE.md` 中的串完全一致；`package.json.description` 必须同时出现在市场条目与英文 README 里。守卫上线即抓到 `RELEASE_ACCEPTANCE.md` 里过时的引擎范围。
- 三个守卫都做了**变异验证**：分别破坏引擎串、README 首段、市场条目描述，检查均以 exit 1 失败；恢复后 exit 0。

### 说明

- 未在 VM 验证：VM 仍停在 `Web authentication failed`（环境阻塞，见 R32）。本轮改动均为文档与 `scripts/check.mjs`，构建产物与 0.1.36 相同（108635 字节）。


## 0.1.36 — 2026-11-11

### 变更

- **重新定位简介**：市场评审唯一的 FAIL 是"我们的一行简介在重复 `dsh-split-workspace` 的卖点，而我们是这一组里格数能力最弱的"。按格数比，那句话等于替对手背书。新简介改为领起我们**独有**的三件事：全键盘排布、命名保存的布局、按「哪一格需要你」跳转。`package.json` 的 `description`、市场条目草稿、中英 README 首段、`docs/SCOPE.md` 已同步。
- **载入去重逻辑补测试**：把 `mvNormalizeViews` 提到 `model.ts` 的纯函数 `mvDedupeViews`，新增两条单元测试（共 21）。

### 修复

- 测试立刻抓到一处**注释与实现不一致**：`mvDedupeViews` 写着"手写名字优先于较新条目"，但实现先比时间戳，名字会被丢掉。已改为"只有双方同等时（都有名字或都没有）才比时间戳"——名字无法再生成，时间戳可以。
- 我这轮用正则改 YAML 时吃掉了 `en:` 键，导致条目草稿变成非法 YAML；已重建并用 `js-yaml` 解析验证通过（keys: url,name,category,description）。

### 说明

- 本轮未在 VM 上做 UI 验证：VM 的 DSH 桌面端仍停留在 `Web authentication failed`（上一轮记录的环境阻塞未解除）。上述改动均为文案与纯逻辑，静态检查与单元测试可覆盖。


## 0.1.35 — 2026-11-11

### 文档

- **中文 README 补齐**：此前英文版已经更新而中文版还是旧的，缺了「把任意会话放进分屏」「跳到需要你处理的格」、`Mod+Alt+J` / `Mod+Alt+S`、分割线键盘（`Shift` 5%、`Home`/`Enter` 复位）、视图重命名与去重语义、性能归因表。现已和英文版逐项对齐（两版用法表均 19 行）。
- **纠正一处已过时的"不支持"说明**：中英两版都写着"点侧栏会话送进分屏不支持，因为要拦截非公开导航"。这句话现在只对**整行点击**成立；送进分屏已经由会话行的悬停按钮与 `…` 菜单提供（走公开插槽）。两版都改为说明这个区别。

### 说明

- 本轮未改动任何运行代码（`client.js` 字节数与 0.1.34 相同）。


## 0.1.34 — 2026-11-11

### 变更

- **注意力口径定为"不含运行中"**（用户 2026-11-11 拍板）：Mod+Alt+J 只在「等待回答」与「完成未读」之间跳转；仅仅在产出内容不算需要你。规则从渲染层移到 model.ts 的纯函数 mvAttentionPanes / mvNextAttentionPane，并加了单元测试锁定——变异验证：把 
unning 也算进去，测试立即失败。
- 说明：窄窗切换器**仍会**显示运行中状态点（那是"看清谁在产出"的展示），与跳转口径不同，属有意设计。

### 实测（win11-test）

- **3 分钟持续负载**（两格同时流式输出）：0 个未捕获错误；JS 堆 53MB → 峰值 85MB → 42MB（回落，无无界增长）；两格均跑到完成；观测到 205 个长任务。
- **长任务归因**（流式期间 CPU 采样，0.5ms，3609 样本）：dsh-multiview **0.0%**、宿主/DSH UI 7.1%、空闲+(program)+GC+原生 92.9%。即长帧不是本插件造成的。
- 数据已写入 README 的 Performance 段。


## 0.1.33 — 2026-11-11

### 新增

- **窄窗切换器显示状态**：舞台宽 < 900 或高 < 520 时只渲染聚焦格，其余格只剩顶栏切换器——原来切换器只显示标题，于是"哪一格正在产出、哪一格在等你"恰好被藏起来了，正是分屏存在的意义。现在切换器按格状态显示圆点（运行中 / 等待回答 / 完成未读），并把状态写进 `aria-label`（如「幂等定义与实例 — 运行中」）。

### 实测（win11-test）

- 舞台 1000px：渲染 3 格；压到 840px：渲染 1 格 + 3 个切换器；点切换器成功换到别的格；压到 480px 高同样收敛；解除约束后恢复 3 格，全程 `scrollWidth - clientWidth = 0`（无横向溢出）。
- 运行中的格在切换器上显示 `data-state="running"`、1 个圆点、标签「幂等定义与实例 — 运行中」。
- 说明：本机窗口无法通过 CDP 缩放（`Emulation` 对该协议无效、VM 无交互 HWND），故窄窗分支是用注入样式把舞台盒子压窄来触发的——`ResizeObserver` 读到的仍是真实测量值，降级逻辑本身未改动。


## 0.1.32 — 2026-11-11

### 新增

- **键盘交换窗格**：`Mod+Alt+S` 把当前格与下一格交换位置（阅读顺序环绕）。此前交换只有鼠标拖拽，在一个主打键盘完整的插件里是缺口。

### 验证方式与边界（重要）

- 交换命令与拖拽共用同一个 `mvSwapLeaves` 路径，拖拽交换已在 VM 上实测通过（`[A,B] → [B,A]`）。
- 宿主的快捷键层**无法用合成按键验证**：对照实验里连宿主自带的 `Mod+Alt+[` 都不响应合成事件。因此改为在 CI 的假宿主启动测试中断言**注册集合**：6 个命令（聚焦上/下、跳到需要你处理的格、与下一格交换、最大化、移除）与 README 完全一致，且每个都有 `resolve`/`label`/`regions`，面板外解析为 `pass`。
- 本轮另做的主题核对：行按钮、Views 按钮、分隔线、重命名输入框在 light/dark 下都取到不同令牌值（如重命名输入框背景 `rgb(255,255,255)` / `rgb(35,35,36)`）。


## 0.1.31 — 2026-11-11

### 修复

- **交换窗格会生成"近似重复"的布局记录**：保存判据原来是**有序**的会话串，p1=a,p2=b 与 p1=b,p2=a 被当成两套不同布局。现在引入"编排签名"=会话集合 + 格数（`a,b@2`）：同一组会话、同样格数视为同一编排，改动的只是排布，于是**就地更新那条记录**而不是新增。
- 载入时对历史数据做一次归一：同一编排只保留最近保存（或带自定义名）的那一条。

### 说明

- 语义澄清：**当前所属的那条布局会被就地编辑**——你在某套已保存的布局上继续移动、交换、增减格，改动落在这一条上，这是设计意图（而不是每次动作都产生新条目）。新增记录只发生在"当前不属于任何布局"的时候。
- 新增两条单元测试（`mvSessionSet`、`mvArrangementKey`），并做了变异验证：把签名改回有序即失败。

### 实测（win11-test）

- 两格 `[A,B]` 拖动交换成 `[B,A]`：布局条数 **2 → 2（未增加）**，且该条名称随顺序更新为「B | A」。
- 该轮测试同时暴露我自己的两个测试缺陷：同步读 DOM（React 未渲染）、以及把"当前布局被就地编辑"误当成"应新增条目"。


## 0.1.30 — 2026-11-11

### 新增

- **重命名已保存的布局**：自动命名来自会话标题，长标题会让列表难扫；现在 Views 每行有 ✎，可就地改名，回车提交、Esc 取消。**手写的名字在之后的布局改动中不会被自动名覆盖**（`customName` 优先）。

### 实测（win11-test，纯 DOM）

- 投放路径四条全部验证：面板关闭时投放 → 打开并落格；存在空格 → 填空格；未满四格 → 由 2 长到 3；四格全满 → **替换聚焦格**（p3 的「命令行笔记工具产品说明」被换成「回复 OK 指令测试」，格数不变）。
- 重命名：输入框出现且已聚焦 → 改为「盯盘 A 组」→ 切换格数后再看，名字仍为「盯盘 A 组」。
- 主题：新按钮在 light/dark 下取到不同令牌色（`rgb(65,118,230)` / `rgb(122,170,255)`）。
- 键盘：行菜单项为 `role="menuitem"`、`tabIndex=0`、`display:flex`。


## 0.1.29 — 2026-11-11

### 新增（盯盘场景的边界内最优）

- **从侧栏把会话放进分屏**：会话行悬停出现分屏按钮，行菜单里同样有一条「在分屏中打开」。不离开分屏即可放入：先填空格 → 未满四格则新增一格 → 四格已满才替换当前聚焦格。走的是宿主公开列表插槽 `sidebar.workspaces.session.row.action` 与 `sidebar.workspaces.session.menu.item`（两者 `replaceRisk: none`），不拦截导航。
- **注意力路由**：需要你处理的格（等待回答或已完成未读）的状态点变成按钮，点它即聚焦该格；新增快捷键 `Mod+Alt+J` 跳到下一个需要你的格。
- **分隔线键盘细化**：`Shift` 每次 5%（原先只有 2%），`Home` / `Enter` / `Space` 恢复均分。

### 文档

- 新增 `docs/SCOPE.md`：明确目标用户与场景（同一窗口盯 2–4 个自行推进的对话）、哪些**刻意不做**以及原因、以及"边界内最优"的具体含义（注意力优先、不离开分屏、键盘完整、克制）。

### 实测（win11-test，真实桌面应用，自定义协议 dsh-app://，无法使用调试钩子，全程走 DOM）

- 侧栏按钮：默认隐藏 → 悬停出现（20px，flex）；点击后分屏打开、该会话成为格标题；四格已满时替换聚焦格。
- 行菜单：出现 `role="menuitem"` 的「在分屏中打开」。
- 分隔线：`Shift+→` 50→55、`→` 55→57、`Home`→50、`Enter`→50，格宽随之 500→549→569 变化。
- 注意力：运行中的格状态点为 `<button>`；先聚焦 p2、再点 p1 的状态点，焦点转到 p1。


## 0.1.28 — 2026-11-11

### 文档更正（声明一致性审计）

- **"卸载后只剩一个 localStorage 键"不实**：实际有两个，`dsh.multiview.v1`（布局与分屏）与 `dsh.multiview.update.v1`（上次更新检查结果）。面板里的「还原」只清前者。中英 README 均已写明。
- **"engines.dsh 接受整个 0.2.x"不实**：区间从 `0.2.1-rc.5` 起，`0.2.0` 与 `rc.5` 之前的 0.2.1 预发布不在范围内。
- **"其他版本 tooltip 都会提示"不实**：tooltip 实际对 `0.2.1.x` 与 `0.2.2.x` 两条线整体静默（补丁级差异预期不改 API），只有其他小版本才追加「DSH x.y.z 尚未验证」。已按实际行为改写。

### 说明

- 这三处均由独立的"声明与实现一致性"审计逐条比对代码后指出，属于同一类问题：文档比实现更绝对。连续两轮修下来，README 的每一句现在都能被代码或实测支持。

## 0.1.27 — 2026-11-11

### 修复

- **`sessions.retain` 返回空值时崩溃**：宿主会话列表竞态期间 `retain` 可能什么都不返回，此前代码直接取 `.ready`，抛出的 TypeError 会落在渲染 effect 里，表现为整格炸掉而不是一条可读的错误。现在显式判空并显示「host has no session reference available yet」。（由集成审计指出，已核实。）

### 文档更正

- README（中英）删除了「只使用公开插槽面」这一说法——**它不成立**。渲染路径确实全部走公开插槽，但另有两处越界：从格内打开文件预览时，按类名在文档里查找宿主自己的文件胶囊并代为点击；以及读取私有 store 字段 `retainedBy.mainView` 判断谁占着原生视图。两处都已写明理由与位置。
- 一句能被 `grep` 推翻的自我描述，比不写更糟。

## 0.1.26 — 2026-11-11

### 修复（我自己在 0.1.16 引入的回归）

- **`engines.dsh` 把 `0.2.2-rc.1` 排除在外**。node-semver 的规则是：预发布版本只有在某个比较器**点名同一 major.minor.patch** 且自身带预发布标记时才算满足。因此 `>=0.2.1-rc.5 <0.3.0` 会**拒绝 `0.2.2-rc.1`**——而本插件正是运行在这个版本上。0.1.16 那次"放宽"实际上从双分支（含 `0.2.2-rc.1`）改成了单分支，反而收窄了支持范围。
- 现在显式枚举每一条预发布线：`>=0.2.1-rc.5 <0.2.2-0 || >=0.2.2-rc.1 <0.2.3-0 || >=0.2.3-rc.1 <0.3.0-0`。
- 文档与清单不一致也一并消除：README 中英两处此前写的是旧的双分支区间。

### 新增护栏

- `scripts/check.mjs` 现在用一份本地实现的 semver 预发布判定（含 `-0`/数值段比较规则）断言区间语义，而不是比对字符串：必须接受 `0.2.1-rc.5`、`0.2.2-rc.1`、`0.2.2`，必须拒绝 `0.3.0-rc.1`、`0.3.0`、`0.1.9`，并要求每条预发布线显式出现。已验证：把区间改回旧值，`check.mjs` 退出码 1 并精确报出该陷阱。

### 其他

- 调试钩子 `window.__mvDebug.version` 之前硬编码为 `0.1.0`，改为取实际版本常量。

## 0.1.25 — 2026-11-09

### 修复

- **"当前视图"永远不亮**：判据拿 `mvViewKey(layout)`（实时布局推导）比 `view.id`（稳定标识），而视图被原地编辑后两者就脱钩（`store.ts` 只更新 layout/name，保留 id）。改为比较 `state.currentViewId`。修复后实测 `data-active=true`、`aria-current=true`、2px 强调条都出现。这也让上一版新加的提示从"死代码"变成真正生效。
- **拖动源透明度 0.55 会把窗格标题压到 4.18:1**（低于 AA）。改为 0.75（标题 8.48:1 浅 / 10.12:1 深），并给窗格头加 1px `state-business-primary` 内描边，让"正在拖动"不依赖降透明度来表达。

### 审计结论（层级已达令牌上限）

- 弹窗 **1.64:1 深 / 1.78:1 浅**，浮层 **1.51:1 深 / 1.00:1 浅**，仍低于 3:1。经第三轮复核确认这是上限：`bg-layer-3` 是最强可用色阶，`--dsw-alias-bg-layer-4` 虽存在但两主题解析为空，唯一的 shadow 类令牌 `illustration-shadow` 是纯色而非阴影配方，`border-l4` 已是最强描边。没有遗漏可用令牌。
- 若要继续提高，只能改用更重的遮罩（`bg-mask-3`/`bg-mask-photo`）——那会把页面压暗到远超常规模态的程度，属重新设计而非调参，故不做。

## 0.1.24 — 2026-11-09

### 变更（弹窗与浮层的层级取到令牌上限）

- 弹窗与已保存视图浮层改用 `bg-layer-3`（深色 `#353638`）并加粗到 1px `border-l4`（浅色 16.1% / 深色 20%）。
- 这是**纯令牌能达到的上限**：宿主没有阴影令牌（只有 `--dsw-alias-illustration-shadow`），且浅色主题下 `bg-layer-1/2/3` 全部等于 `#ffffff`，因此浅色下浮层的唯一层级线索就是描边。
- 实测上限：弹窗 **1.64:1 深 / 1.78:1 浅**，浮层 **1.51:1 深 / 1.00:1 浅**；仍低于 3:1 的非文本阈值，属宿主主题表达的固有约束，已写入 `docs/DARK-MODE-AUDIT.md`，不再继续投入。

### 对比度收尾

- 错误提示实测 5.14:1 浅 / 6.15:1 深（上一版 4.4976:1，差 0.002 未达 AA）。
- 静态复算：0 处低于 AA 的可见文本组合。

## 0.1.23 — 2026-11-09

### 修复（界面覆盖矩阵审计）

- **`.mv-strip` 完全没有样式**：它是工具栏右侧的窗格标题条，元素被渲染但没有任何选择器。窄窗口下会换行并压到窗格标题头上。现在单行不换行、超出横向滚动且隐藏滚动条（实测 530px 视口下不再重叠）。
- **"未检测到插件市场"却显示"已是最新版本"**：`unsupported` 状态落到了 idle 的分支。现在有独立标题「未检测到插件市场」，实测市场与 registry 双双不可达时正确显示。
- **嵌套会话行的层级**：`stage.ts` 的树形缩进上限是 3 级，但样式只处理了 `data-depth="1"`，2、3 级会退回正文尺寸与主色。选择器改为 `:not([data-depth="0"])`。
- **拖动源没有任何视觉状态**：此前只有落点态 `data-drop`。新增 `data-drag-source` 与对应样式（透明度 0.55）。

### 说明

- 覆盖矩阵共 53 个界面 × 80 个状态、188 个适用单元格，审计结果为 74 已样式化且实测、66 已样式化未实测、27 部分继承、21 无样式。上述四项是本轮修复的根因；其余"无样式"项集中在弹窗/浮层的浅色描边与禁用态透明度，已在此前版本或文档中处理说明。

## 0.1.22 — 2026-11-09

### 修复（令牌审计的收尾项）

- 错误提示文字：`state-error-primary` 在浅色下是 **4.4976:1**，差 0.002 不到 AA。改为与 `label-primary` 做 92/8 混合后为 **5.14:1**（深色 6.15:1）。
- 会话搜索框：静止态描边原是 `border-l2`（浅色 **1.26:1**），且浅色下填充与页面同色，输入框几乎不可辨。改用宿主最强的 `border-l4`（浅色 16.1% / 深色 20%）并加到 1px。
- 已保存视图的当前项：此前唯一线索是 **1.11:1** 的背景，几乎看不出。新增 `aria-current` 与 2px `state-business-primary` 左缘内阴影。

### 说明

- 审计同时确认：剩余"低对比"项集中在浅色的表面层级（弹窗/浮层描边 1.32:1、选中态背景 1.11:1）。这是宿主浅色主题用发丝线而非色阶表达层级的固有结果，不是插件可单独解决的问题；相关数值与理由已写入 `docs/DARK-MODE-AUDIT.md`。

## 0.1.21 — 2026-11-09

### 修复（第二轮：审计复核后修正我自己上一版的错误）

- 深色遮罩改用宿主真正的 scrim 令牌 `--dsw-alias-bg-mask-1`（浅色 `#0000003d` / 深色 `#00000080`）。上一版用 `color-mix(bg-base 62%)` 混合，等于拿页面底色盖页面，深色下 scrim 差值为 **1.00:1**，遮罩形同虚设。
- 主按钮改用 `color-mix(business 88%, label-primary)`（浅色 **5.09:1** / 深色 **8.72:1**）。上一版的双层 `inset 0 0 0 100px` 只能填满 ≤200px 的盒子，标签一宽就会露出原始色（退回 4.23:1），且把 hover 令牌烘进了常态。
- 弹窗与浮层改用 `bg-layer-2`（深色 `#2c2c2e`）。**修正一处错误结论**：此前文档称"深色只有 `bg-layer-1`"，实际 `bg-layer-2/3` 都存在（`#2c2c2e` / `#353638`）。
- 状态点降亮只作用于 `waiting` / `unread`，idle 点保持宿主设计的颜色（此前无差别降亮会让 idle 点到 1.76:1）。

### 新增（可访问性）

- 更新弹窗成为真正的模态框：`aria-modal`、打开时焦点进入、Tab 被限制在框内、Escape 关闭、关闭后焦点回到触发按钮。
- 窗格分隔线可用键盘调整：`tabIndex`、`aria-valuenow/min/max`、`aria-label`，方向键每次移动 2%（实测 50 → 52）。
- 已保存视图浮层支持 Escape 与外部点击关闭，并暴露 `aria-expanded` / `aria-haspopup`。
- 形状 chip 暴露 `aria-pressed`，更新按钮暴露 `aria-haspopup="dialog"`。

### 清理

- 删除早已不可达的死代码：`.mv-live-hidden`（0.1.15 移除档位功能后残留）、`.mv-note-action`，以及 `stage.ts` 里两条只服务 `.mv-live-hidden` 的焦点守卫。
- 修复一个特异性并列导致的缺陷：被其它视图占用的嵌套会话行，悬停时文字会变亮、看起来可点。

## 0.1.20 — 2026-11-09

### 修复（浅色/深色对比度审计）

- 内容文字从 `label-tertiary` 改为 `label-secondary`：格标题、chip、提示、选择器分组与空态、视图删除。浅色 **3.71:1 → 5.8:1**，深色 8.54:1 → 12.11:1。插件已不再使用 `label-tertiary`。
- 更新弹窗主按钮：用两层 `inset` 的 `interactive-bg-hover` 压深/提亮底色，浅色 **4.23:1 → 4.79:1**、深色 **7.83:1 → 9:1**（暗色实测像素 `rgb(142,183,255)` 与预测一致），没有引入任何颜色字面量。
- 选择器搜索框补 `::placeholder` 令牌色：深色 **3.41:1 → 10.4:1**（此前是浏览器默认 `#757575`，不随主题变化）。
- 状态点：琥珀/绿色令牌在两套主题取值相同，浅色只有 2.15/2.28:1；浅色下加 `brightness(0.75)` 提到 **3.7/3.91:1**，深色不变。
- 弹窗与已保存视图浮层改用 `bg-layer-1`：深色下与页面同色（1.00:1）的问题消除。
- 深色遮罩不再用 `label-primary` 混合（会把页面从 `#151517` 提亮到 `#474749`），改为 `bg-base` 混合，改由抬升的弹窗面提供层次。

### 文档

- 新增 `docs/DARK-MODE-AUDIT.md`：审计方法、缺陷表、修复前后数值，以及两处**刻意不改**的地方（分隔线属装饰性；深色层只有 `bg-layer-1`，无法表达更高层级）。

## 0.1.19 — 2026-11-09

### 修复

- **主按钮悬停后看不见字**：`.mv-dialog-button:hover`（类 + 伪类，特异性 0,2,0）压过了 `.mv-dialog-button--primary`（0,1,0）的背景，浅色按钮底配上浅色文字。现在为主按钮补了 `:hover` 规则（保持深色底 + `brightness(0.92)`），并顺手补了 `:disabled` 与 `:focus-visible`。实测悬停时 `rgb(65,118,230)` 底 + 白字。

## 0.1.18 — 2026-11-08

### 修复

- **更新检查改为「registry 优先、市场兜底」**：版本发现直接问 `registry.npmjs.org/dsh-multiview/latest`（通常几百毫秒），失败才退回市场接口。触发原因：市场插件的 `/dsh-market/api/v1/updates?name=...` 实测要 40–75 秒，且返回 `"latestVersion": null`（它自己解析不了 npm），导致每次检查都必然失败。
- 安装路径不变：仍然走市场；若市场不可用，弹窗给出 `dsh plugin add dsh-multiview` 或插件页的手动升级办法，不再摆出一个注定失败的按钮。
- 没有插件市场的 profile 里，检查也能正常工作（只在需要安装时才提示手动）。

### 变更

- `scripts/check.mjs` 放开**唯一一个**外部端点：npm registry（`registry.npmjs.org/dsh-multiview/latest`），并断言它只出现一次、其余外部 URL 仍然禁止、fetch 调用上限从 2 提到 3。README 中同步披露这条外部请求（`credentials: omit`、`referrerPolicy: no-referrer`，只读公共包元数据）。

## 0.1.17 — 2026-11-08

### 修复

- **更新弹窗里的重复动作**：弹窗打开本身就意味着「要检查更新」，里面再放一个「检查更新」按钮是在让人重复自己。现在按钮随状态而定：检查中/无更新/失败只有「关闭」，失败多一个「重试」，有更新是「稍后 / 立即更新」。标题也随状态变化（发现新版本 / 已是最新版本 / 检查更新失败 / 正在更新）。
- **`signal is aborted without reason` 这类报错**：超时后不再把 DOMException 原文丢给用户，改为「插件市场响应超时（30 秒）」并附上升级办法；网络类错误显示「无法连接插件市场」。
- **超时预算与市场实际耗时不符**：实测本机 `/dsh-market/api/v1/updates/summary` 需要约 23 秒，而旧版 20 秒就把请求中断了。检查预算提高到 30 秒（安装仍是 20 秒）。
- **失败的检查会残留「有新版本」**：检查失败时清空 `available / latest`，避免顶栏红点和弹窗文案继续声称有更新；同时打开弹窗时若上次结果超过 10 分钟或上次失败，会重新检查一次。

### 测量

- 同一台机器上：`/dsh-market/api/v1/capabilities` 42ms；`/updates/summary` 22.7s；`/updates?name=...` 超过 30s 无响应。版本发现超时是市场侧索引慢导致的，插件侧只能如实呈现并提供手动升级路径。

## 0.1.16 — 2026-11-07

### 新增

- **启动冒烟测试**（	est/boot.test.mjs）：用假宿主（假 React、假插槽、假会话）驱动真实 client.js，断言 patch 安装、面板注册、以及两格布局真的渲染出来。这次开发中两次「白屏」类回归（组件体里遗留标识符、pane 结构被改坏）现在都会在 CI 里失败。
- erify.yml：每次推送跑构建 + check + 16 个测试。
- README 增加四格截图；npm 包内包含 docs/images/。
- issue 模板（bug / feature）与状态、支持章节。

### 变更

- engines.dsh 放宽为 >=0.2.1-rc.5 <0.3.0：不再因为 DSH 升了个小版本就把安装拦下来。未验证的宿主版本会在顶栏 tooltip 显示「DSH x.y.z 尚未验证」。


## 0.1.15 — 2026-11-07

### 变更

- **删除冻结/暂停功能**：分屏的唯一目的是同时看见内容，因此不再提供任何让某一格停止渲染的入口；格内始终实时渲染。

### 新增

- docs/UPSTREAM-PROPOSAL.md：致 DSH 上游的建议书（带实测数据），提出给 conversation.content 增加可选的 priority: foreground | background 渲染优先级，让宿主可以请求「后台格合并渲染但保持可见」，而不是由插件遮挡内容。

## 0.1.14 — 2026-11-07

### 变更

- **移除全部自动遮挡**：轻档（隐藏内容）、强档（冻结全部非聚焦格）、智能档（轮换点亮）以及顶栏的渲染预算按钮都已删除。分屏的目的就是同时看见内容，插件不再替用户决定遮挡哪一格。
- **改为每格手动冻结**：格头新增暂停/播放按钮，只冻结你亲手点的那一格；占位文案明确写出「已冻结 —— 点此恢复实时渲染」。冻结状态随布局持久化。

### 测量（为什么不再做自动降级）

- 一份 12s 四路流式的 CPU profile 自耗时归类：`(program)`（布局/绘制/GC 等非 JS）75.5%、DSH app shell 18.0%、DSH 官方 bundle 5.9%、**本插件 0.6%**。
- 结论：可见的格必须付布局与绘制成本，插件侧没有"既看得见又更便宜"的杠杆；任何自动降级都等价于替你遮挡内容。
- 尝试过并在测量后否决的方案：`content-visibility:hidden`（p95 193ms）、周期揭示每 4s 显示 0.7s（8.1fps、单帧最长 1.4s，比全实时还差）、`contain:strict`（无可测收益）。

## 0.1.13 — 2026-11-07

### 新增

- **智能档（渲染预算第 3 档）**：聚焦格实时渲染，另外轮流点亮一格（每 4 秒），其余格暂停。顶栏开关点击循环 0 → 1 → 2 → 3 → 0。

### 修复

- **旋转会重挂整棵会话**：轮换时 pane 在「隐藏容器 / 可见位置」之间移动，React 树位置变化导致 unmount + 重新 retain，实测反而更差（13.7fps / p95 270ms）。改为结构固定、只切 `data-lit` 属性后恢复到 44.8fps / p95 20ms。
- **旋转抢焦点**：重新挂载时 composer 自动聚焦，被当成用户切换格，导致焦点与轮换互相追逐。加 900ms 旋转宽限期，忽略期间的焦点事件。
- **冷启动 retain 失败**：会话库尚未 ready 就调用 `sessions.retain`，格内显示 `打开会话失败：sessions.retain: unknown session`。改为等 `phase === ready` 再 retain。

### 测量

- 确定性工作负载（四格静止内容 + 脚本化滚动 10s，各档重复 2 次）：全部档位 ≈ 63fps / p95 ≈ 16.5ms —— 交互早已达标，档位只影响「多格同时流式」的渲染成本。
- 流式（每档单独起流）：0 档 p95 71ms / 27.7fps；1 档 p95 33ms / 54.7fps；2 档 p95 55–91ms；3 档 p95 20ms / 44.8fps。顺序 A/B 因 transcript 增长与 VM 负载漂移而不可用，已弃用该组数据。

## 0.1.12 — 2026-11-07

### 变更

- 性能开关改为**三档渲染预算**（点击循环）：0 全部实时（默认）→ 1 轻档（非聚焦格保留挂载但跳过布局/绘制，内容持续更新）→ 2 强档（非聚焦格卸载渲染）。
- 真机（win11-test，四路同时流式，15s 同协议）实测：全部实时 p95 71ms / 27.7fps；**轻档 p95 33ms / 54.7fps / 长任务 0**；强档 p95 91ms / 31.3fps；content-visibility 方案 p95 193ms 已否决。

## 0.1.11 — 2026-11-07

### 新增

- **性能模式（可选，默认关闭）**：顶栏「视图」左边的仪表盘图标。开启后非聚焦格暂停实时渲染，只保留标题与「实时渲染已暂停」占位；点击该格立即恢复。
  - 真机（win11-test，DSH 0.2.2-rc.1）四路同时长流式实测：**p95 140ms → 58ms**，帧率 24.4 → 44.1fps，p50 19.3 → 15.8ms（1 格实时 + 3 格暂停）。
  - 根因记录：CPU profile 显示分屏插件自身只占 0.6% 自耗时，大头是被四人份"虚拟化 transcript 逐 chunk 测量/重渲染 + 渲染器非 JS 开销"占据；因此唯一有效杠杆就是减少同时在渲染的格子。

## 0.1.10 — 2026-11-07

首个通过 **npm Trusted Publishing（OIDC）** 发布的版本：仓库中没有任何 npm token 或 secret，打 tag 即由 GitHub Actions 用 OIDC 换取短期凭据发布，并附带 provenance 签名。

- workflow 不再使用 setup-node 的 registry-url：它会写入 _authToken=${NODE_AUTH_TOKEN}，空值会让 npm 退回 token 认证而不是走 OIDC 交换。
- 发布命令为 npm publish --access public --provenance。

## 0.1.9 — 2026-11-07

### 基础设施

- CI 发布改为 **npm Trusted Publishing（OIDC）**：仓库不再保存任何 npm token，打 tag 即发布；本次同时是该通道的验证发布。

## 0.1.8 — 2026-11-07

### 变更

- 更新按钮图标改为两种语义状态：无更新时是「圈内向上箭头」（检查/升级），有更新可装时切换为「下载入托盘」图标，配合红点表示可安装；不再使用容易被读成「刷新」的循环箭头。

## 0.1.7 — 2026-11-07

### 修复

- **顶栏两个图标完全不显示**：MvGlyph 被当成普通函数调用（MvGlyph(path) 而不是 h(MvGlyph,{path})），组件根本没渲染成 SVG，改颜色当然没用。改为正常创建元素后图标出现。
- 图标前景色统一 label-primary（浅色主题近黑、深色主题近白），视图数量角标改为中性底色 + 主题边框，不再盖住图标。

## 0.1.6 — 2026-11-06

### 变更

- **点分屏按当前对话进入**：从某个对话点「分屏」时，若该对话已在某个视图里就恢复那个视图；否则新建一个以它开头的视图，不再抢占别的已保存视图。
- **视图就地编辑**：在当前视图里调整格数/绑定/关闭格子只更新这个视图，不会因为组合变了就多出一个新视图；只有全新组合才新建（关闭到只剩 1 格时该视图会被收起）。
- **选择列表标出占用**：已在其他视图里的会话在列表中置灰、不可选，并在右侧标出它所在的视图名。

### 性能

- 拖动分割线不再走 React 状态：拖动期间直接改两个格的 flex-grow，松手才提交一次比例（实测拖动中 state.ratio 保持不变、松手后落到 0.3724）。
- 格内对话按 sessionId memo 化：聚焦切换、拖拽、悬停只重绘框架，不重绘 transcript。

### 修复

- 顶栏图标/文字对比度不足（跟随主题 token：默认 label-secondary，悬停 label-primary）；视图与更新按钮保持图标化。

## 0.1.5 — 2026-11-06

### 修复

- **格内点文件不再死胡同**：分屏是全局面板，DSH 此时不挂右栏会话面，点文件会弹「sidebarRight: no session surface is mounted」。现在格内点击文件/图片引用会**自动切到该会话的原生视图**再打开预览（消息在可视范围内时预览直接弹出，否则落到原生视图再点一次）。

### 变更

- 顶栏按钮：视图改为图标 + 数量角标，检查更新移到视图按钮右侧，两者同为 24px 图标按钮。

## 0.1.4 — 2026-11-06

### 新增

- **按工作区分组的会话列表**：列表按工作区分组（顺序跟侧栏一致，默认工作区在前），组名作为小标题；只有一个工作区时不显示标题，保持干净。
- 发布准备：package.json 去掉 private，补 keywords（含 dsh-plugin）、homepage、ugs、publishConfig，prepack 自动跑构建 + 自检。

## 0.1.3 — 2026-11-06

### 变更

- **会话选择列表重排**：按最近活跃时间倒序（与侧栏默认工作区的顺序一致）；子对话以 ↳ 缩进跟随其主对话，父会话不可见时子对话仍按子层缩进；已归档会话一律不显示。

## 0.1.2 — 2026-11-06

### 新增

- **视图（saved splits）**：分屏里绑定两个以上会话后自动记住（名称=各格标题用 `|` 连接），顶栏「视图」下拉可一键恢复；最多保存 12 个。
- **检查更新**：顶栏右侧新增刷新图标。每 24h 自动检查一次（结果写 `localStorage`），失败按 1h→2h→4h…→12h 指数退避；有更新时图标带红点，点击弹确认框，确认后调用插件市场的公开更新 API v1（`/dsh-market/api/v1/updates` 启动、`/operations` 轮询）自动更新。未装市场、或当前是本地 `link:` 安装时，图标会说明原因而不是假装能更新。
- 所有市场请求带 20s 超时，慢注册表不会把顶栏卡在「检查中」。

### 变更

- **打开分屏不再自动挑会话**：没有历史布局时，每格显示会话列表让你选，而不是随机绑一个最近会话。
- **关闭一格 = 回到会话列表**：对已绑定的一格点 ✕ 会清空该格（保留分屏形状），不再把两格塌成单个会话；对已空的格再点 ✕ 才移除该格。

## 0.1.1 — 2026-11-05

### 修复

- **分割线拖拽丢帧**：拖拽监听原在 `useEffect` 里挂载，React 提交晚于 `pointerdown`，快速拖动的前几帧被丢弃（在 win11-test 真实桌面窗口里复现：120px 拖动只产生 0.7px 的效果）。改为在 `pointerdown` 内**同步**挂 window 监听，并用 ref 记录最后比例。

### 变更

- `engines.dsh` 扩为 `>=0.2.1-rc.5 <0.2.2-0 || >=0.2.2-rc.1 <0.3.0`：已在 **0.2.2-rc.1** 的真实桌面应用上验证核心链路（面板、2/3/4 格、格内流式、格内 `ask_user_question` 与作答）。

### 验证（2026-11-06）

- **格内审批**：win11-test 真实桌面（0.2.2-rc.1）新建会话 → 请求 `danger-full-access` 写系统目录 → 审批卡在格内出现 → 格内拒绝 → 目标文件未生成。
- **四路长流式压测**：4 格同时四路长文输出（60s 采样）p50 16.7ms / p95 50ms / 最长帧 150ms / 2 个 >50ms 长任务。平均仍近 60fps，未做降频（保持"每格都是真实 Chat"）。
- **live profile 安装**：`plugin_manager install_bundle` 装入 desktop profile，`include:multiview` 立即 active（未重启 DSH）；侧栏图标需刷新一次窗口。

## 0.1.0 — 2026-11-05

首个可发布版本。

### 新增

- 侧栏「分屏」面板：一个中央舞台同时挂载 2–4 个真实会话，每格是原生 Chat（composer、流式、工具卡、审批卡、`ask_user_question`、附件、斜杠命令、停止/排队）。
- 递归二分布局树 + 三种预置（左右 2 格、1 大 + 2 叠、2×2）。
- 分割线拖拽调整比例（0.22–0.78 夹取），格头拖拽交换会话，聚焦格最大化/还原。
- 每格独立的会话选择器（搜索 + 最近会话，自动排除空会话与归档会话）。
- 布局持久化到 `localStorage['dsh.multiview.v1']`，刷新/重启后恢复；空位保留不左移。
- 快捷键命令（聚焦上一/下一格、最大化、移除）并出现在「设置 → 快捷键」；桌面端带默认键，Web 端按设计不绑默认。
- 格级 + 面板级 React 错误边界，任何一格崩溃不影响其余格与主列。
- 中英文文案；`scripts/check.mjs` 发布自检（manifest/产物/文案对齐/体积/无网络与 eval）。

### 已知限制

- 格内不能用右栏的文件预览与改动评审（全局面板激活时 DSH 会卸下右栏会话面）；请用格头 ↗ 回到原生视图。
- 格内不能新建会话、不能切换 Trajectory/插件视图。
- 最多 4 格；不做自动休眠。
- `win11-test` 真机与 desktop profile 尚未验收（见 `docs/RELEASE_ACCEPTANCE.md`）。
