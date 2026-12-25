---
name: color-tags
description: 给 Antigravity 会话打颜色标签（红/橙/黄/绿/蓝/紫/灰）、自定义各颜色语义名称、按颜色或标签筛选会话、同步左侧原生会话栏彩色圆点。当用户要求给当前或指定会话标颜色、打标签、查某种颜色的会话、或修改颜色标签名称时使用。
---

# 会话颜色标签 (Color Tags)

本 Skill 通过内部脚本 `scripts/color-tags.mjs` 直接连接本机 Antigravity `ConversationService` 与插件持久化存储（不向模型暴露任何 MCP Tools），实现会话标色、文字标签、颜色命名与左侧栏彩色圆点双向同步，数据与左侧导航栏的「颜色标签」可视化看板实时互通。

## 7 色调色盘

默认不预设固定业务文案（未命名时仅展示干净纯色圆点）；用户可在看板顶部右键任意颜色胶囊直接命名，或让 Agent 通过下方命令修改：

| 颜色键 | 圆点 | 默认色名 |
|---|---|---|
| `red` | 🔴 | 红 |
| `orange` | 🟠 | 橙 |
| `yellow` | 🟡 | 黄 |
| `green` | 🟢 | 绿 |
| `blue` | 🔵 | 蓝 |
| `purple` | 🟣 | 紫 |
| `gray` | ⚪ | 灰 |
| `none` | — | 清除颜色 |

## 命令调用（路径相对于本 Skill 目录）

本 Skill 位于 `~/.gemini/config/plugins/color-tags/skills/color-tags/`，执行时会自动读取当前会话环境中的 `$ANTIGRAVITY_LS_ADDRESS`、`$ANTIGRAVITY_CSRF_TOKEN` 与 `$ANTIGRAVITY_CONVERSATION_ID`，并同步刷新 UI 看板的连接桥：

### 1. 给当前或指定会话打颜色 / 文字标签

不传 `--id` 时默认操作当前会话（`$ANTIGRAVITY_CONVERSATION_ID`）：

```bash
# 给当前会话标为橙色，并加上 release 标签
node ~/.gemini/config/plugins/color-tags/skills/color-tags/scripts/color-tags.mjs set --color=orange --add-tag=release

# 给指定会话改颜色、改标题、置顶或归档
node ~/.gemini/config/plugins/color-tags/skills/color-tags/scripts/color-tags.mjs set \
  --id=<CONVERSATION_ID> \
  --color=green \
  --title="Auth token refresh refactor" \
  --pinned=true

# 清除当前会话颜色或移除某个标签
node ~/.gemini/config/plugins/color-tags/skills/color-tags/scripts/color-tags.mjs set --color=none --remove-tag=release
```

### 2. 查询 / 筛选会话列表

```bash
# 列出全部会话（含已标色与未标色统计）
node ~/.gemini/config/plugins/color-tags/skills/color-tags/scripts/color-tags.mjs list

# 按颜色（支持 red/orange/.../untagged 或中文「红」「未标色」）、标签或关键词筛选
node ~/.gemini/config/plugins/color-tags/skills/color-tags/scripts/color-tags.mjs list --color=red
node ~/.gemini/config/plugins/color-tags/skills/color-tags/scripts/color-tags.mjs list --color=untagged
node ~/.gemini/config/plugins/color-tags/skills/color-tags/scripts/color-tags.mjs list --tag=release --query=auth
```

### 3. 给颜色命名 / 开关左侧栏圆点与标签同步

```bash
# 查看当前 7 色命名
node ~/.gemini/config/plugins/color-tags/skills/color-tags/scripts/color-tags.mjs palette

# 自定义颜色标签名称（传空字符串 "" 可清除名称恢复纯色圆点）
node ~/.gemini/config/plugins/color-tags/skills/color-tags/scripts/color-tags.mjs palette --red="紧急" --orange="待发版" --green="已完成"

# 开关左侧原生会话标题前的彩色圆点或 [标签] 前缀
node ~/.gemini/config/plugins/color-tags/skills/color-tags/scripts/color-tags.mjs palette --sync-dot=true --sync-tags=false
```
