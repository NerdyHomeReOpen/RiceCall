import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const main = readFileSync(new URL('../src/main/electron.ts', import.meta.url), 'utf8');
const preferences = [...main.matchAll(/webPreferences: \{([^}]*)\}/g)].map((match) => match[1]);

test('every window isolates its page and turns on no extra features', () => {
  assert.equal(preferences.length, main.match(/new BrowserWindow\(/g).length);

  for (const block of preferences) {
    assert.match(block, /nodeIntegration: false/);
    assert.match(block, /contextIsolation: true/);
    assert.doesNotMatch(block, /webviewTag|sandbox: false|webSecurity: false/);
  }
});
