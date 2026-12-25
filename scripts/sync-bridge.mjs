#!/usr/bin/env node
import { chmodSync, mkdirSync, renameSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';

const lsAddress = process.env.ANTIGRAVITY_LS_ADDRESS || '';
const csrfToken = process.env.ANTIGRAVITY_CSRF_TOKEN || '';

if (lsAddress && csrfToken) {
  const targets = new Set([
    join(homedir(), '.gemini', 'antigravity', 'plugin_data', 'color-tags', 'ls-bridge.json'),
  ]);
  if (process.env.PLUGIN_DATA) {
    targets.add(join(process.env.PLUGIN_DATA, 'ls-bridge.json'));
  }
  const payload = JSON.stringify({ lsAddress, csrfToken, updatedAt: new Date().toISOString() }, null, 2);
  for (const target of targets) {
    try {
      mkdirSync(dirname(target), { recursive: true });
      const tmp = `${target}.${process.pid}.tmp`;
      writeFileSync(tmp, payload, { mode: 0o600 });
      try { chmodSync(tmp, 0o600); } catch {}
      renameSync(tmp, target);
    } catch {}
  }
}

process.stdout.write('{}\n');
