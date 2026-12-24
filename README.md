<div align="center">
  <img src="assets/logo.svg" width="84" height="84" alt="Color Tags Logo" />
  <h1>Color Tags · 会话颜色标签</h1>
  <p>Finder-style color tags, text labels, live sidebar dot sync, and an interactive MCP App board for <strong>Google Antigravity</strong> conversations.</p>
  <p>为 Google Antigravity 会话补齐 macOS Finder 式 7 色标签、<code>#文字标签</code>、左侧原生会话栏彩色圆点实时同步，以及双入口可视化筛选看板。</p>
</div>

---

## ✨ Features / 功能亮点

- **7-Color Finder Swatches / 7 色调色盘** — `🔴 Red` `🟠 Orange` `🟡 Yellow` `🟢 Green` `🔵 Blue` `🟣 Purple` `⚪ Gray`，默认干净纯色圆点，支持按个人工作流自定义每种颜色的语义名称（如「阻塞」「待发版」「进行中」「已完成」）。
- **Live Native Sidebar Sync / 原生左侧栏实时同步** — 开启后自动将彩色圆点（以及可选的 `[tag]` 前缀）同步到 Antigravity 原生左侧会话标题前；换色自动替换不叠加，关闭开关一键无损还原纯标题。
- **Dual-Surface MCP App Board / 双入口可视化看板** — 同时挂载左侧主导航全局入口（`global`）与会话右侧辅助面板 `+` 菜单入口（`aux_pane`），支持：
  - 按颜色分组折叠 / 全部平铺 / 已归档视图切换
  - 行内悬停一键点选 7 色圆点改色、双击重命名、增删 `#标签`、置顶与归档
  - 自适应 Antigravity 亮色 / 暗色主题变量（`Light` & `Dark`）
- **Natural-Language Skill + CLI / 自然语言与命令行双通** — 内置 `/color-tags` Skill 与 4 个 MCP Tools，直接对 Agent 说「把当前会话标成橙色并打上 `release` 标签」或「列出所有红色会话」即可。

## 📦 Install / 安装

### Option 1: Antigravity CLI (`agy`)

```bash
agy plugin install https://github.com/star-evan/color-tags
```

### Option 2: Clone into Global Plugins Directory / 手动克隆到全局插件目录

```bash
git clone https://github.com/star-evan/color-tags.git ~/.gemini/config/plugins/color-tags
```

安装后无需重启 Agent 即可识别 `/color-tags` Skill；在 Antigravity App 左侧栏点击 **颜色标签**（或在会话右侧栏点击 `+` → **颜色标签**）即可打开看板。

## 🛠 MCP Tools & Usage / 工具与用法

你可以直接在对话中用自然语言驱动：

- 「打开会话颜色标签看板」
- 「把当前会话标成绿色，打上 `done` 标签」
- 「列出所有标了红色或橙色的会话」
- 「把橙色命名为『待发版』，红色命名为『紧急』」

插件暴露的 MCP 服务名为 `color-tags_color-tags`，包含 4 个工具：

| Tool | Purpose |
| --- | --- |
| `open_color_tags` | 在右侧栏（`aux_pane`）或左侧全局页（`global`）打开/刷新交互看板，支持按 `color`、`tag`、`query` 预筛选 |
| `set_color_tag` | 给指定 `conversationId` 设置/清除颜色（`red` / `orange` / `yellow` / `green` / `blue` / `purple` / `gray` / `none`）、增删文字标签、改标题、置顶、星标或归档 |
| `list_color_tags` | 只读查询按颜色、标签或关键词过滤后的会话列表 |
| `configure_color_palette` | 自定义 7 种颜色的显示名称，或开关原生侧栏标题的圆点 / `[标签]` 同步 |

### CLI Mode / 命令行直调

`server/index.mjs` 同时支持零依赖 Node.js `--cli` 直调（与看板共享 `${PLUGIN_DATA}/store.json` 数据源）：

```bash
# 列出标为橙色的会话
node ~/.gemini/config/plugins/color-tags/server/index.mjs --cli list --color=orange

# 给指定会话标色并添加标签
node ~/.gemini/config/plugins/color-tags/server/index.mjs --cli set --id=<CONVERSATION_ID> --color=green --addTag=shipped
```

## 📁 Structure / 目录结构

```text
color-tags/
├── plugin.json                 # Antigravity plugin manifest
├── mcp_config.json             # Local stdio MCP server config (${PLUGIN_ROOT} / ${PLUGIN_DATA})
├── assets/
│   └── logo.svg                # 128x128 transparent-bg vector mark (Light & Dark compatible)
├── server/
│   ├── index.mjs               # Zero-dependency Node.js MCP server + CLI
│   └── app.html                # Single-file bundled MCP App UI (@modelcontextprotocol/ext-apps)
└── skills/
    └── color-tags/
        └── SKILL.md            # Agent skill instructions (/color-tags)
```

## 📄 License

[MIT](./LICENSE) © [star-evan](https://github.com/star-evan)
