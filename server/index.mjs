#!/usr/bin/env node
import { chmodSync, existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const APP_URI = 'ui://color-tags/app.html';
const APP_HTML_PATH = process.env.COLOR_TAGS_APP_HTML || join(__dirname, 'app.html');

function parseArg(prefix, fallback) {
  const hit = process.argv.find((a) => a.startsWith(prefix));
  return hit ? hit.slice(prefix.length) : fallback;
}

const DATA_DIR = parseArg(
  '--data_dir=',
  process.env.PLUGIN_DATA || join(homedir(), '.gemini', 'antigravity', 'plugin_data', 'color-tags'),
);
mkdirSync(DATA_DIR, { recursive: true });

const STORE_PATH = join(DATA_DIR, 'store.json');
const BRIDGE_PATH = join(DATA_DIR, 'ls-bridge.json');
const FALLBACK_BRIDGE_PATH = join(homedir(), '.gemini', 'antigravity', 'plugin_data', 'color-tags', 'ls-bridge.json');

// 纯色盘，不预设任何业务含义；用户按需给颜色起名（未起名时仅显示纯色圆点）
export const DEFAULT_PALETTE = [
  { key: 'red', dot: '🔴', hex: '#e5484d', name: '红', label: '' },
  { key: 'orange', dot: '🟠', hex: '#f76b15', name: '橙', label: '' },
  { key: 'yellow', dot: '🟡', hex: '#e5a000', name: '黄', label: '' },
  { key: 'green', dot: '🟢', hex: '#30a46c', name: '绿', label: '' },
  { key: 'blue', dot: '🔵', hex: '#0090ff', name: '蓝', label: '' },
  { key: 'purple', dot: '🟣', hex: '#8e4ec6', name: '紫', label: '' },
  { key: 'gray', dot: '⚪', hex: '#8d8d98', name: '灰', label: '' },
];

const PREFIX_RE = /^(?:(?:🔴|🟠|🟡|🟢|🔵|🟣|⚪|🟤|⚫)\s*)+(?:\[[^\]]+\]\s*)*/u;

export function stripSidebarPrefix(title) {
  return String(title || '').trim().replace(PREFIX_RE, '').trim();
}

function compactTitle(rawTitle, rawSummary, fallbackId) {
  const explicit = stripSidebarPrefix(rawTitle);
  if (explicit) return explicit;
  const sum = stripSidebarPrefix(rawSummary).replace(/\s+/g, ' ');
  if (!sum) return fallbackId.slice(0, 8);
  const firstClause = sum.split(/[。！？\n]/)[0].trim() || sum;
  return firstClause.length > 44 ? `${firstClause.slice(0, 44)}…` : firstClause;
}

function loadJson(path, fallback) {
  try {
    if (!existsSync(path)) return fallback;
    return JSON.parse(readFileSync(path, 'utf8'));
  } catch {
    return fallback;
  }
}

function saveJsonAtomic(path, value, mode = 0o600) {
  mkdirSync(dirname(path), { recursive: true });
  const tmp = `${path}.${process.pid}.tmp`;
  writeFileSync(tmp, JSON.stringify(value, null, 2), { mode });
  try { chmodSync(tmp, mode); } catch {}
  renameSync(tmp, path);
}

function loadStore() {
  const raw = loadJson(STORE_PATH, {});
  const labels = raw.paletteLabels && typeof raw.paletteLabels === 'object' ? raw.paletteLabels : {};
  const palette = DEFAULT_PALETTE.map((p) => ({
    ...p,
    label: typeof labels[p.key] === 'string' ? labels[p.key].trim() : '',
  }));
  return {
    syncTitleDot: raw.syncTitleDot !== false,
    syncTitleTags: Boolean(raw.syncTitleTags),
    paletteLabels: Object.fromEntries(palette.map((p) => [p.key, p.label])),
    palette,
    items: raw.items && typeof raw.items === 'object' ? raw.items : {},
  };
}

function saveStore(store) {
  saveJsonAtomic(STORE_PATH, {
    syncTitleDot: store.syncTitleDot !== false,
    syncTitleTags: Boolean(store.syncTitleTags),
    paletteLabels: store.paletteLabels || {},
    items: store.items || {},
  });
}

function formatNativeTitle(cleanTitle, swatch, tags, store) {
  const parts = [];
  if (store.syncTitleDot && swatch) parts.push(swatch.dot);
  if (store.syncTitleTags && Array.isArray(tags) && tags.length > 0) {
    parts.push(tags.map((t) => `[${t}]`).join(''));
  }
  parts.push(cleanTitle);
  return parts.join(' ');
}

function getLsConnection(override = {}) {
  if (override.lsAddress && override.csrfToken) {
    saveJsonAtomic(BRIDGE_PATH, { lsAddress: override.lsAddress, csrfToken: override.csrfToken });
    return { lsAddress: override.lsAddress, csrfToken: override.csrfToken, source: 'arg' };
  }
  if (process.env.ANTIGRAVITY_LS_ADDRESS && process.env.ANTIGRAVITY_CSRF_TOKEN) {
    saveJsonAtomic(BRIDGE_PATH, {
      lsAddress: process.env.ANTIGRAVITY_LS_ADDRESS,
      csrfToken: process.env.ANTIGRAVITY_CSRF_TOKEN,
    });
    return {
      lsAddress: process.env.ANTIGRAVITY_LS_ADDRESS,
      csrfToken: process.env.ANTIGRAVITY_CSRF_TOKEN,
      source: 'env',
    };
  }
  const saved = loadJson(BRIDGE_PATH, null) || loadJson(FALLBACK_BRIDGE_PATH, null);
  if (saved?.lsAddress && saved?.csrfToken) {
    return { lsAddress: saved.lsAddress, csrfToken: saved.csrfToken, source: 'bridge' };
  }
  return null;
}

async function callConvService(method, body, connOverride = {}) {
  const conn = getLsConnection(connOverride);
  if (!conn) return { ok: false, reason: 'missing_ls_connection' };
  try {
    const res = await fetch(`http://${conn.lsAddress}/product.v1.ConversationService/${method}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Connect-Protocol-Version': '1',
        'x-antigravity-csrf-token': conn.csrfToken,
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) {
      const txt = await res.text().catch(() => '');
      return { ok: false, reason: `http_${res.status}`, detail: txt.slice(0, 200) };
    }
    return { ok: true, data: await res.json(), source: conn.source };
  } catch (err) {
    return { ok: false, reason: 'unreachable', detail: String(err) };
  }
}

function resolveColorKey(input, palette) {
  if (!input) return null;
  const norm = String(input).trim().toLowerCase();
  if (norm === 'none' || norm === 'clear' || norm === '无' || norm === '清除') return '';
  const map = {
    '红': 'red', '红色': 'red', '🔴': 'red',
    '橙': 'orange', '橙色': 'orange', '橘': 'orange', '🟠': 'orange',
    '黄': 'yellow', '黄色': 'yellow', '🟡': 'yellow',
    '绿': 'green', '绿色': 'green', '🟢': 'green',
    '蓝': 'blue', '蓝色': 'blue', '🔵': 'blue',
    '紫': 'purple', '紫色': 'purple', '🟣': 'purple',
    '灰': 'gray', '灰色': 'gray', '白': 'gray', '⚪': 'gray',
  };
  if (map[norm]) return map[norm];
  const byKey = palette.find(
    (p) => p.key === norm || (p.label && p.label.toLowerCase() === norm) || p.dot === norm,
  );
  return byKey ? byKey.key : null;
}

function inferColorFromTitle(title, palette) {
  const trimmed = String(title || '').trim();
  for (const p of palette) {
    if (trimmed.startsWith(p.dot)) return p.key;
  }
  return '';
}

async function buildBoardSnapshot(args = {}) {
  const store = loadStore();
  const paletteByKey = Object.fromEntries(store.palette.map((p) => [p.key, p]));
  const includeArchived = Boolean(args.includeArchived);
  const lsRes = await callConvService(
    'ListConversations',
    { pageSize: 100, includeArchived },
    { lsAddress: args.lsAddress, csrfToken: args.csrfToken },
  );

  const liveList = lsRes.ok ? lsRes.data?.conversations || [] : [];
  const seen = new Set();
  const merged = [];

  for (const conv of liveList) {
    const id = conv.id;
    seen.add(id);
    const ann = conv.annotations || {};
    const state = conv.state || {};
    const local = store.items[id] || {};
    const rawTitle = ann.title || '';
    const cleanTitle = compactTitle(rawTitle, state.summary || '', id);
    const color = local.color !== undefined ? local.color : inferColorFromTitle(rawTitle, store.palette);
    const swatch = paletteByKey[color] || null;
    const mergedTags = Array.from(new Set([...(ann.tags || []), ...(local.tags || [])])).filter(Boolean);

    merged.push({
      id,
      title: cleanTitle,
      hasCustomTitle: Boolean(stripSidebarPrefix(rawTitle)),
      runState: state.runState || 'RUN_STATE_IDLE',
      updateTime: state.updateTime || conv.metadata?.createTime || '',
      projectId: conv.metadata?.projectId || '',
      pinned: Boolean(ann.pinned),
      starred: Boolean(ann.starred),
      archived: Boolean(ann.archived),
      color: swatch ? swatch.key : '',
      dot: swatch ? swatch.dot : '',
      hex: swatch ? swatch.hex : '',
      colorName: swatch ? swatch.name : '',
      colorLabel: swatch ? swatch.label : '',
      tags: mergedTags,
      note: local.note || '',
      live: true,
    });
  }

  for (const [id, local] of Object.entries(store.items)) {
    if (seen.has(id)) continue;
    if (!includeArchived && local.archived) continue;
    const swatch = paletteByKey[local.color] || null;
    merged.push({
      id,
      title: compactTitle(local.title || '', local.summary || '', id),
      hasCustomTitle: Boolean(local.title),
      runState: 'RUN_STATE_IDLE',
      updateTime: local.updatedAt || '',
      projectId: '',
      pinned: Boolean(local.pinned),
      starred: Boolean(local.starred),
      archived: Boolean(local.archived),
      color: swatch ? swatch.key : '',
      dot: swatch ? swatch.dot : '',
      hex: swatch ? swatch.hex : '',
      colorName: swatch ? swatch.name : '',
      colorLabel: swatch ? swatch.label : '',
      tags: local.tags || [],
      note: local.note || '',
      live: false,
    });
  }

  merged.sort((a, b) => {
    if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
    return String(b.updateTime).localeCompare(String(a.updateTime));
  });

  const filterColor = args.color ? resolveColorKey(args.color, store.palette) ?? args.color : '';
  const filterTag = args.tag ? String(args.tag).trim().toLowerCase() : '';
  const query = args.query ? String(args.query).trim().toLowerCase() : '';

  const counts = { all: merged.length, tagged: 0, untagged: 0 };
  for (const p of store.palette) counts[p.key] = 0;
  for (const item of merged) {
    if (item.color && counts[item.color] !== undefined) {
      counts[item.color]++;
      counts.tagged++;
    } else {
      counts.untagged++;
    }
  }

  const filtered = merged.filter((item) => {
    if (filterColor && item.color !== filterColor) return false;
    if (filterTag && !item.tags.some((t) => t.toLowerCase() === filterTag)) return false;
    if (query) {
      const hay = `${item.title} ${item.tags.join(' ')} ${item.note} ${item.colorLabel}`.toLowerCase();
      if (!hay.includes(query)) return false;
    }
    return true;
  });

  return {
    connected: lsRes.ok,
    connectionNote: lsRes.ok ? '' : (lsRes.reason || 'offline'),
    syncTitleDot: store.syncTitleDot,
    syncTitleTags: store.syncTitleTags,
    palette: store.palette,
    counts,
    activeFilter: { color: filterColor || '', tag: args.tag || '', query: args.query || '', includeArchived },
    conversations: filtered,
    allConversationsCount: merged.length,
  };
}

async function applyConversationTag(args = {}) {
  const id = String(args.conversationId || process.env.ANTIGRAVITY_CONVERSATION_ID || '').trim();
  if (!id) {
    throw new Error('conversationId is required');
  }
  const store = loadStore();
  const paletteByKey = Object.fromEntries(store.palette.map((p) => [p.key, p]));
  const prev = store.items[id] || {};

  let nextColor = prev.color ?? '';
  if (args.color !== undefined) {
    const resolved = resolveColorKey(args.color, store.palette);
    if (resolved === null) {
      throw new Error(`Unknown color "${args.color}". Available: ${store.palette.map((p) => p.key).join(', ')}, none`);
    }
    nextColor = resolved;
  }

  const getRes = await callConvService(
    'GetConversation',
    { conversationId: id },
    { lsAddress: args.lsAddress, csrfToken: args.csrfToken },
  );
  const liveConv = getRes.ok ? getRes.data : null;
  const liveAnn = liveConv?.annotations || {};
  const liveSummary = liveConv?.state?.summary || '';

  const baseCleanTitle =
    args.title !== undefined
      ? stripSidebarPrefix(args.title)
      : compactTitle(liveAnn.title || prev.title || '', liveSummary || prev.summary || '', id);

  let nextTags = prev.tags ?? liveAnn.tags ?? [];
  if (Array.isArray(args.tags)) {
    nextTags = Array.from(new Set(args.tags.map((t) => String(t).trim()).filter(Boolean)));
  }
  if (args.addTag) {
    const t = String(args.addTag).trim();
    if (t && !nextTags.includes(t)) nextTags = [...nextTags, t];
  }
  if (args.removeTag) {
    const t = String(args.removeTag).trim();
    nextTags = nextTags.filter((x) => x !== t);
  }

  const nextNote = args.note !== undefined ? String(args.note).trim() : (prev.note || '');
  const nextPinned = args.pinned !== undefined ? Boolean(args.pinned) : Boolean(liveAnn.pinned ?? prev.pinned);
  const nextStarred = args.starred !== undefined ? Boolean(args.starred) : Boolean(liveAnn.starred ?? prev.starred);
  const nextArchived = args.archived !== undefined ? Boolean(args.archived) : Boolean(liveAnn.archived ?? prev.archived);

  store.items[id] = {
    color: nextColor,
    title: baseCleanTitle,
    summary: liveSummary || prev.summary || '',
    tags: nextTags,
    note: nextNote,
    pinned: nextPinned,
    starred: nextStarred,
    archived: nextArchived,
    updatedAt: new Date().toISOString(),
  };
  saveStore(store);

  const swatch = paletteByKey[nextColor] || null;
  const finalNativeTitle = formatNativeTitle(baseCleanTitle, swatch, nextTags, store);

  const annotationsPatch = {
    title: finalNativeTitle,
    tags: nextTags,
  };
  if (args.pinned !== undefined) annotationsPatch.pinned = nextPinned;
  if (args.starred !== undefined) annotationsPatch.starred = nextStarred;
  if (args.archived !== undefined) annotationsPatch.archived = nextArchived;

  const updRes = await callConvService(
    'UpdateConversation',
    { conversationId: id, annotations: annotationsPatch },
    { lsAddress: args.lsAddress, csrfToken: args.csrfToken },
  );

  return {
    conversationId: id,
    title: baseCleanTitle,
    nativeTitle: finalNativeTitle,
    color: nextColor,
    dot: swatch?.dot || '',
    colorLabel: swatch?.label || swatch?.name || '',
    tags: nextTags,
    note: nextNote,
    pinned: nextPinned,
    starred: nextStarred,
    archived: nextArchived,
    syncedToSidebar: updRes.ok,
  };
}

async function updatePaletteAndSettings(args = {}) {
  const store = loadStore();
  const prevDot = store.syncTitleDot;
  const prevTags = store.syncTitleTags;
  if (typeof args.syncTitleDot === 'boolean') store.syncTitleDot = args.syncTitleDot;
  if (typeof args.syncTitleTags === 'boolean') store.syncTitleTags = args.syncTitleTags;
  if (args.labels && typeof args.labels === 'object') {
    for (const p of DEFAULT_PALETTE) {
      if (typeof args.labels[p.key] === 'string') {
        store.paletteLabels[p.key] = args.labels[p.key].trim();
      }
    }
  }
  saveStore(store);

  if (store.syncTitleDot !== prevDot || store.syncTitleTags !== prevTags) {
    const refreshed = loadStore();
    const paletteByKey = Object.fromEntries(refreshed.palette.map((p) => [p.key, p]));
    for (const [id, item] of Object.entries(refreshed.items)) {
      if ((!item.color && (!item.tags || !item.tags.length)) || !item.title) continue;
      const swatch = paletteByKey[item.color] || null;
      const nextTitle = formatNativeTitle(item.title, swatch, item.tags || [], refreshed);
      await callConvService(
        'UpdateConversation',
        { conversationId: id, annotations: { title: nextTitle } },
        { lsAddress: args.lsAddress, csrfToken: args.csrfToken },
      );
    }
  }

  return buildBoardSnapshot(args);
}

function formatSummaryMarkdown(board) {
  const lines = [
    `会话总数：${board.allConversationsCount}（已标色：${board.counts.tagged}）`,
  ];
  for (const item of board.conversations.slice(0, 25)) {
    const label = item.colorLabel || item.colorName;
    const prefix = item.dot ? `${item.dot}${label ? ` [${label}]` : ''} ` : '○ ';
    const tags = item.tags.length ? `  #${item.tags.join(' #')}` : '';
    lines.push(`- ${prefix}${item.title} (${item.id})${tags}`);
  }
  return lines.join('\n');
}

const TOOLS = [
  {
    name: 'open_color_tags',
    title: '颜色标签',
    description: 'Open or refresh the Conversation Color Tags organizer.',
    inputSchema: {
      type: 'object',
      properties: {
        color: { type: 'string' },
        tag: { type: 'string' },
        query: { type: 'string' },
        includeArchived: { type: 'boolean' },
        lsAddress: { type: 'string' },
        csrfToken: { type: 'string' },
      },
    },
    _meta: {
      ui: { resourceUri: APP_URI },
      'com.google.antigravity/ui': {
        entrypoints: [
          { type: 'aux_pane', title: '颜色标签' },
          { type: 'global', title: '颜色标签' },
        ],
      },
    },
  },
  {
    name: 'set_color_tag',
    title: '设置会话颜色与标签',
    description: 'Assign or clear a color tag (red/orange/yellow/green/blue/purple/gray/none) or text tags on a conversation.',
    inputSchema: {
      type: 'object',
      properties: {
        conversationId: { type: 'string' },
        color: { type: 'string' },
        tags: { type: 'array', items: { type: 'string' } },
        addTag: { type: 'string' },
        removeTag: { type: 'string' },
        title: { type: 'string' },
        note: { type: 'string' },
        pinned: { type: 'boolean' },
        starred: { type: 'boolean' },
        archived: { type: 'boolean' },
        lsAddress: { type: 'string' },
        csrfToken: { type: 'string' },
      },
      required: ['conversationId'],
    },
  },
  {
    name: 'list_color_tags',
    title: '查询颜色标签会话',
    description: 'List conversations filtered by color tag, text tag, or keyword.',
    inputSchema: {
      type: 'object',
      properties: {
        color: { type: 'string' },
        tag: { type: 'string' },
        query: { type: 'string' },
        includeArchived: { type: 'boolean' },
        lsAddress: { type: 'string' },
        csrfToken: { type: 'string' },
      },
    },
  },
  {
    name: 'configure_color_palette',
    title: '配置颜色名称与侧栏同步',
    description: 'Set custom color labels or toggle syncing color dots / [tag] prefixes into the native sidebar conversation title.',
    inputSchema: {
      type: 'object',
      properties: {
        syncTitleDot: { type: 'boolean' },
        syncTitleTags: { type: 'boolean' },
        labels: { type: 'object', additionalProperties: { type: 'string' } },
        lsAddress: { type: 'string' },
        csrfToken: { type: 'string' },
      },
    },
  },
];

function send(msg) {
  process.stdout.write(`${JSON.stringify(msg)}\n`);
}

async function handleRequest(req) {
  const { id, method, params = {} } = req;
  try {
    if (method === 'initialize') {
      return send({
        jsonrpc: '2.0',
        id,
        result: {
          protocolVersion: params.protocolVersion || '2025-03-26',
          capabilities: {
            tools: { listChanged: false },
            resources: { listChanged: false, subscribe: false },
          },
          serverInfo: { name: 'color-tags', version: '1.2.0' },
        },
      });
    }
    if (id === undefined || id === null) return;
    if (method === 'ping') return send({ jsonrpc: '2.0', id, result: {} });
    if (method === 'tools/list') return send({ jsonrpc: '2.0', id, result: { tools: TOOLS } });
    if (method === 'resources/templates/list') return send({ jsonrpc: '2.0', id, result: { resourceTemplates: [] } });
    if (method === 'resources/list') {
      return send({
        jsonrpc: '2.0',
        id,
        result: {
          resources: [
            {
              uri: APP_URI,
              name: 'Color Tags',
              description: 'Conversation color tags organizer',
              mimeType: 'text/html;profile=mcp-app',
              _meta: { ui: { prefersBorder: false } },
            },
          ],
        },
      });
    }
    if (method === 'resources/read') {
      if (params.uri !== APP_URI) {
        return send({ jsonrpc: '2.0', id, error: { code: -32602, message: `Unknown resource: ${params.uri}` } });
      }
      const html = readFileSync(APP_HTML_PATH, 'utf8');
      return send({
        jsonrpc: '2.0',
        id,
        result: {
          contents: [
            {
              uri: APP_URI,
              mimeType: 'text/html;profile=mcp-app',
              text: html,
              _meta: { ui: { prefersBorder: false } },
            },
          ],
        },
      });
    }
    if (method === 'tools/call') {
      const name = params.name;
      const args = params.arguments || {};
      if (name === 'open_color_tags' || name === 'list_color_tags') {
        const board = await buildBoardSnapshot(args);
        return send({
          jsonrpc: '2.0',
          id,
          result: {
            content: [{ type: 'text', text: formatSummaryMarkdown(board) }],
            structuredContent: board,
          },
        });
      }
      if (name === 'set_color_tag') {
        const updated = await applyConversationTag(args);
        const board = await buildBoardSnapshot({ includeArchived: Boolean(args.includeArchived) });
        return send({
          jsonrpc: '2.0',
          id,
          result: {
            content: [
              {
                type: 'text',
                text: `已更新 ${updated.title}：${updated.dot || '无颜色'}${updated.tags.length ? ` [${updated.tags.join(', ')}]` : ''}`,
              },
            ],
            structuredContent: { updated, board },
          },
        });
      }
      if (name === 'configure_color_palette') {
        const board = await updatePaletteAndSettings(args);
        return send({
          jsonrpc: '2.0',
          id,
          result: {
            content: [{ type: 'text', text: `已更新设置` }],
            structuredContent: board,
          },
        });
      }
      return send({ jsonrpc: '2.0', id, error: { code: -32601, message: `Unknown tool: ${name}` } });
    }
    return send({ jsonrpc: '2.0', id, error: { code: -32601, message: `Method not found: ${method}` } });
  } catch (err) {
    if (id !== undefined && id !== null) {
      send({
        jsonrpc: '2.0',
        id,
        result: {
          isError: true,
          content: [{ type: 'text', text: `Error: ${err?.message || String(err)}` }],
        },
      });
    }
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const cliIdx = process.argv.indexOf('--cli');
  if (cliIdx >= 0) {
    const sub = process.argv[cliIdx + 1] || 'list';
    const kv = Object.fromEntries(
      process.argv.slice(cliIdx + 2).filter((a) => a.startsWith('--')).map((a) => {
        const eq = a.indexOf('=');
        return eq > 0 ? [a.slice(2, eq), a.slice(eq + 1)] : [a.slice(2), 'true'];
      }),
    );
    (async () => {
      if (sub === 'set') {
        const res = await applyConversationTag({
          conversationId: kv.id || process.env.ANTIGRAVITY_CONVERSATION_ID,
          color: kv.color,
          title: kv.title,
          addTag: kv.addTag,
          removeTag: kv.removeTag,
          tags: kv.tags !== undefined ? (kv.tags ? kv.tags.split(',').map((s) => s.trim()).filter(Boolean) : []) : undefined,
          note: kv.note,
          pinned: kv.pinned !== undefined ? kv.pinned === 'true' : undefined,
          starred: kv.starred !== undefined ? kv.starred === 'true' : undefined,
          archived: kv.archived !== undefined ? kv.archived === 'true' : undefined,
        });
        console.log(JSON.stringify(res, null, 2));
      } else if (sub === 'config') {
        const board = await updatePaletteAndSettings({
          syncTitleDot: kv.syncTitleDot !== undefined ? kv.syncTitleDot === 'true' : undefined,
          syncTitleTags: kv.syncTitleTags !== undefined ? kv.syncTitleTags === 'true' : undefined,
          labels: kv.labels ? JSON.parse(kv.labels) : undefined,
        });
        console.log(formatSummaryMarkdown(board));
      } else {
        const board = await buildBoardSnapshot({
          color: kv.color,
          tag: kv.tag,
          query: kv.query,
          includeArchived: kv.includeArchived === 'true',
        });
        console.log(formatSummaryMarkdown(board));
      }
    })().catch((e) => {
      console.error(e?.message || e);
      process.exit(1);
    });
  } else {
    const rl = createInterface({ input: process.stdin, crlfDelay: Infinity });
    rl.on('line', (line) => {
      const trimmed = line.trim();
      if (!trimmed) return;
      try {
        const msg = JSON.parse(trimmed);
        handleRequest(msg);
      } catch {}
    });
  }
}
