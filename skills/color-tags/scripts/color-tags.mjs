#!/usr/bin/env node
import { runCli } from '../../../server/index.mjs';

runCli(process.argv.slice(2)).catch((err) => {
  console.error(err?.message || err);
  process.exit(1);
});
