#!/usr/bin/env node

const { spawnSync } = require('child_process');
const { existsSync, mkdirSync } = require('fs');
const { join } = require('path');

const REPO_URL = 'https://github.com/feed-mob/claude-code-marketplace.git';
const ROOT_DIR = join(__dirname, '..');
const VENDOR_DIR = join(ROOT_DIR, 'vendor');
const TARGET_DIR = join(VENDOR_DIR, 'claude-code-marketplace');

function run(command, args, options = {}) {
  const result = spawnSync(command, args, { stdio: 'inherit', ...options });
  if (result.status !== 0) {
    throw new Error(`Command ${command} ${args.join(' ')} failed with code ${result.status ?? 'unknown'}`);
  }
}

function ensureRepo() {
  if (!existsSync(VENDOR_DIR)) {
    mkdirSync(VENDOR_DIR, { recursive: true });
  }
  if (!existsSync(TARGET_DIR)) {
    run('git', ['clone', '--depth', '1', REPO_URL, TARGET_DIR]);
    return;
  }
  run('git', ['-C', TARGET_DIR, 'fetch', '--all', '--prune']);
  run('git', ['-C', TARGET_DIR, 'reset', '--hard', 'origin/main']);
}

try {
  const bundledSkill = join(ROOT_DIR, 'dist', 'vendor', 'claude-code-marketplace', 'plugins', 'direct-spend-visualizer', 'skills', 'SKILL.md');
  if (!existsSync(bundledSkill) || existsSync(join(ROOT_DIR, 'tsconfig.json'))) {
    ensureRepo();
  }
  console.log(`[setup-plugin] Ready: ${TARGET_DIR}`);
} catch (error) {
  console.error('[setup-plugin] Failed to prepare plugin repository:', error.message);
  process.exit(1);
}
