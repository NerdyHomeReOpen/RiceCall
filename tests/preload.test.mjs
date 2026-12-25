import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { Script } from 'node:vm';

// Electron runs a sandboxed preload as a classic script; an import, an export or TypeScript syntax leaves every window without ipcRenderer.
test('the preload script is a classic script', () => {
  const source = readFileSync(new URL('../src/main/preload.js', import.meta.url), 'utf8');
  assert.doesNotThrow(() => new Script(source));
});
