#!/usr/bin/env node
/**
 * One-command launcher: `npm start` (or `node start.js`) from the repo root.
 *
 *   1. Installs backend + frontend dependencies the first time.
 *   2. Starts the API on http://localhost:3001 (Rate My Professor proxy).
 *   3. Starts the app on http://localhost:3000 and opens it in your browser.
 *
 * Ctrl+C stops both.
 */
const { spawn, spawnSync } = require('child_process');
const fs   = require('fs');
const path = require('path');

const [major] = process.versions.node.split('.').map(Number);
if (major < 18) {
  console.error(`Node 18 or newer is required (you have ${process.version}). Get it at https://nodejs.org`);
  process.exit(1);
}

const root = __dirname;
const dirs = { backend: path.join(root, 'backend'), frontend: path.join(root, 'frontend') };

for (const [name, dir] of Object.entries(dirs)) {
  if (fs.existsSync(path.join(dir, 'node_modules'))) continue;
  console.log(`\n▸ Installing ${name} dependencies (first run only)…\n`);
  const r = spawnSync('npm install', { cwd: dir, stdio: 'inherit', shell: true });
  if (r.status !== 0) process.exit(r.status || 1);
}

let stopping = false;

const backend  = spawn('npm start',             { cwd: dirs.backend,  stdio: 'inherit', shell: true });
const frontend = spawn('npm run dev -- --open', { cwd: dirs.frontend, stdio: 'inherit', shell: true });

// The app works without the API (ratings are prebaked), so a backend failure
// such as port 3001 already being in use is a warning, not a reason to quit.
backend.on('exit', code => {
  if (!stopping && code) console.warn('\n⚠ API stopped — the app still works; only live rating lookups are off.\n');
});

function kill(child) {
  if (child.exitCode !== null) return;
  // With shell: true, child is the shell; on Windows its children survive a plain kill().
  if (process.platform === 'win32') spawnSync('taskkill', ['/pid', String(child.pid), '/T', '/F'], { stdio: 'ignore' });
  else child.kill();
}
function stopAll(code = 0) {
  if (stopping) return;
  stopping = true;
  kill(backend);
  kill(frontend);
  process.exit(code);
}

frontend.on('exit', code => stopAll(code ?? 0));
process.on('SIGINT', () => stopAll(0));
process.on('SIGTERM', () => stopAll(0));
