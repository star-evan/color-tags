---
name: color-tags
description: 给 Antigravity 会话打颜色标签（红/橙/黄/绿/蓝/紫/灰）、自定义各颜色语义、按颜色或标签筛选会话，或在右侧面板打开可视化颜色标签看板。当用户要求给当前或指定会话标颜色、打标签、查某种颜色的会话、改调色盘含义或打开标签看板时使用。
---

# 会话颜色标签 (Color Tags)

本插件提供 MCP 服务 `color-tags_color-tags`，管理会话的颜色标签、文字标签与侧边栏彩色圆点同步，并提供交互式 MCP App 看板（支持右侧栏 `aux_pane` 和左侧全局视图 `global`）。

## 7 色调色盘（默认纯色圆点，用户可在看板设置或工具中按需给颜色起名）

| 颜色键 | 圆点 | 颜色 | 说明 |
|---|---|---|---|
| `red` | 🔴 | 红 | 可在看板设置中自定义语义名称（如「紧急 / 阻塞」） |
| `orange` | 🟠 | 橙 | 可自定义语义名称（如「待发版 / 待验」） |
| `yellow` | 🟡 | 黄 | 可自定义语义名称（如「进行中」） |
| `green` | 🟢 | 绿 | 可自定义语义名称（如「已完成」） |
| `blue` | 🔵 | 蓝 | 可自定义语义名称（如「调研 / 设计」） |
| `purple` | 🟣 | 紫 | 可自定义语义名称（如「专项 / 实验」） |
| `gray` | ⚪ | 灰 | 可自定义语义名称（如「搁置」） |
| `none` | — | 无 | 清除会话颜色标签 |

## 调用方式

通过 `call_mcp_tool` 调用 `ServerName: "color-tags_color-tags"`：

1. **给当前或指定会话标颜色 / 打标签**（`ToolName: "set_color_tag"`）：
   - 先从当前环境或 `<user_information>` 的 `Conversation ID` 获取 `conversationId`。
   - 如果 MCP 服务尚未缓存本地 Language Server 连接桥（首次返回 `syncedToSidebar: false`），先在终端把当前环境的 `$ANTIGRAVITY_LS_ADDRESS` 和 `$ANTIGRAVITY_CSRF_TOKEN` 写入插件桥接文件（不要把 token 打印到输出里）：
     ```bash
     python3 -c 'import json, os, pathlib; p = pathlib.Path.home()/".gemini/antigravity/plugin_data/color-tags/ls-bridge.json"; p.parent.mkdir(parents=True, exist_ok=True); p.write_text(json.dumps({"lsAddress": os.environ["ANTIGRAVITY_LS_ADDRESS"], "csrfToken": os.environ["ANTIGRAVITY_CSRF_TOKEN"]})); p.chmod(0o600)'
     ```
     写完再调一次 `set_color_tag` 或 `open_color_tags`，看板和左侧边栏就会实时双向同步。
   - 参数示例：
     ```json
     {
       "conversationId": "<Conversation ID>",
       "color": "orange",
       "addTag": "release",
       "title": "Auth token refresh refactor"
     }
     ```

2. **打开可视化颜色标签看板**（`ToolName: "open_color_tags"`）：
   - 直接调用 `open_color_tags`（可带 `color`、`tag`、`query` 预筛选），会自动在右侧辅助面板打开交互看板，用户在面板里悬停任意会话行即可一键点选圆点换色、双击改名、增删标签、置顶、归档。

3. **按颜色 / 标签查会话**（`ToolName: "list_color_tags"`）：
   - 只读查询并返回匹配会话列表，不改变面板状态。

4. **修改颜色含义或开关侧边栏圆点同步**（`ToolName: "configure_color_palette"`）：
   - 传 `labels: { "orange": "待上线", ... }`、`syncTitleDot: true/false` 或 `syncTitleTags: true/false`。

## CLI 直调兜底（当当前会话尚未启用 MCP 工具时）

若当前会话提示 MCP 工具尚未启用，可直接调用同一个脚本的 `--cli` 模式（共享同一份持久化数据与侧边栏同步逻辑）：

```bash
# 给当前会话标颜色 / 打标签
node ~/.gemini/config/plugins/color-tags/server/index.mjs --cli set --color=orange --addTag=release

# 按颜色或关键词列出会话
node ~/.gemini/config/plugins/color-tags/server/index.mjs --cli list --color=orange
```
