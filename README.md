<div align="center">
  <img src="assets/logo.svg" width="84" height="84" alt="Color Tags Logo" />
  <h1>Color Tags · 会话颜色标签</h1>
  <p>Finder-style color tags, right-click inline tag naming, live sidebar dot sync, and a visual board + pure Agent Skill for <strong>Google Antigravity</strong>.</p>
  <p>为 Google Antigravity 会话补齐 macOS Finder 式 7 色标签、右键原地命名、左侧原生会话栏彩色圆点实时同步，以及可视化筛选看板 + 纯 Skill 驱动。</p>
</div>

---

## ✨ Features / 功能亮点

- **Visual Organizer Board / 可视化筛选看板** — 挂载在 Antigravity 左侧主导航栏（**颜色标签**）与会话右侧辅助面板 `+` 菜单：
  - 按颜色分组折叠 / 全部列表 / 未标色快捷筛选 / 归档视图切换
  - **右键直接命名标签**：对着顶部任意颜色胶囊（或分组标题）**点右键**即可原地输入/修改该颜色的名称（回车或失焦即存，清空即恢复纯色圆点）
  - 行内悬停一键点选 7 色圆点改色、双击重命名会话、增删 `#标签`、置顶与归档
  - 自适应 Antigravity 亮色与暗色主题（`Light` & `Dark`）
- **Live Native Sidebar Sync / 原生左侧栏实时同步** — 开启后自动将 `🔴` `🟠` `🟢` 等彩色圆点（及可选的 `[标签]`）同步到 Antigravity 原生会话标题最前方；换色自动替换不叠加，关闭开关无损还原纯标题。
- **Pure Skill for Agents / 纯 Skill 驱动（零 MCP Tool 污染）** — UI 宿主内部接口全部设为 `visibility: ["app"]`，**不向大模型暴露任何 MCP Tool**；Agent 侧与 Antigravity 内置 `conversations` Skill 一致，直接通过内置 `color-tags` Skill 脚本操作会话颜色与标签，轻量干脆。
- **Auto Bridge & Offline Cache / 自动重连与全量离线兜底** — 通过生命周期 Hook 自动同步本地 Language Server 连接，并缓存全量会话快照（含未标色会话），重启客户端后也不会丢失未标色列表。

## 📦 Install / 安装

### Option 1: Antigravity CLI (`agy`)

```bash
agy plugin install https://github.com/star-evan/color-tags
```

### Option 2: Clone into Global Plugins Directory / 手动克隆到全局插件目录

```bash
git clone https://github.com/star-evan/color-tags.git ~/.gemini/config/plugins/color-tags
```

## 💬 Usage / 使用方式

### 1. 可视化看板（UI）

- 在 Antigravity App 左侧栏点击 **颜色标签**（或在任意会话右侧面板点击 `+` → **颜色标签**）。
- **打标签**：鼠标悬停任意未标色或已标色会话行，点击右侧浮现的 7 色圆点即可一键标色/取消。
- **给颜色起名**：在顶部颜色筛选条上，**右键点击任意颜色胶囊**即可原地输入名称（如「紧急」「待发版」「进行中」），按 `Enter` 保存。

### 2. 对话自然语言 & Skill（`/color-tags`）

在对话中直接对 Agent 说（或输入 `/color-tags`）：

- 「把当前会话标成橙色并打上 `release` 标签」
- 「列出所有标了红色的会话」
- 「把红色标签命名为『紧急』，绿色命名为『已完成』」

Skill 内部封装的零依赖脚本 `skills/color-tags/scripts/color-tags.mjs` 也支持直接在终端调用：

```bash
# 列出全部会话（含已标色与未标色）
node ~/.gemini/config/plugins/color-tags/skills/color-tags/scripts/color-tags.mjs list

# 给当前会话标色并加标签
node ~/.gemini/config/plugins/color-tags/skills/color-tags/scripts/color-tags.mjs set --color=orange --add-tag=release

# 给颜色标签命名
node ~/.gemini/config/plugins/color-tags/skills/color-tags/scripts/color-tags.mjs palette --red="紧急" --green="已完成"
```

## 📁 Structure / 目录结构

```text
color-tags/
├── plugin.json                              # Antigravity plugin manifest
├── hooks.json                               # Auto-syncs local LS connection on session turns
├── mcp_config.json                          # Mounts app-only `ui://` board (0 tools exposed to LLM)
├── assets/
│   └── logo.svg                             # 128x128 transparent-bg vector mark (Light & Dark)
├── scripts/
│   └── sync-bridge.mjs                      # Lightweight lifecycle hook bridge updater
├── server/
│   ├── index.mjs                            # Zero-dep UI resource host + shared storage engine
│   └── app.html                             # Single-file bundled UI board
└── skills/
    └── color-tags/
        ├── SKILL.md                         # Pure Skill instructions for Agents (/color-tags)
        └── scripts/
            └── color-tags.mjs               # Skill CLI entrypoint
```

## 📄 License

[MIT](./LICENSE) © [star-evan](https://github.com/star-evan)
