import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';

const MAIN_DIR = fileURLToPath(new URL('../src/main/', import.meta.url));
const preload = readFileSync(join(MAIN_DIR, 'preload.js'), 'utf8');

const mainSource = readdirSync(MAIN_DIR, { recursive: true })
  .filter((file) => file.endsWith('.ts') && file !== 'preload.js')
  .map((file) => readFileSync(join(MAIN_DIR, file), 'utf8'))
  .join('\n');

function channels(source, call) {
  return new Set([...source.matchAll(new RegExp(`${call}\\(\\s*['"]([^'"]+)['"]`, 'g'))].map((match) => match[1]));
}

// electron-audio-loopback-josh registers these itself in initMain().
const PACKAGE_CHANNELS = ['enable-loopback-audio', 'disable-loopback-audio'];

const listened = channels(mainSource, 'ipcMain\\.(?:on|once)');
const handled = channels(mainSource, 'ipcMain\\.handle');

test('every channel the preload script sends on has a listener in the main process', () => {
  const sent = channels(preload, 'ipcRenderer\\.(?:send|sendSync)');
  assert.ok(sent.size > 50);

  assert.deepEqual(
    [...sent].filter((channel) => !listened.has(channel)),
    [],
  );
});

test('every channel the preload script invokes has a handler in the main process', () => {
  const invoked = channels(preload, 'ipcRenderer\\.invoke');
  assert.ok(invoked.size > 0);

  assert.deepEqual(
    [...invoked].filter((channel) => !handled.has(channel) && !PACKAGE_CHANNELS.includes(channel)),
    [],
  );
});

test('every literal channel the main process registers is used by the preload script', () => {
  const used = channels(preload, 'ipcRenderer\\.(?:send|sendSync|invoke)');

  assert.deepEqual(
    [...listened, ...handled].filter((channel) => !used.has(channel)),
    [],
  );
});
