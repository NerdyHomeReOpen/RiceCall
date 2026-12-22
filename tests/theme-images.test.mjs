import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

const { saveThemeImage } = await import('@/main/custom-themes/images');

test('a theme image is stored under a directory and name the main process picks', (t) => {
  const userDataPath = mkdtempSync(join(tmpdir(), 'theme-images-'));
  t.after(() => rmSync(userDataPath, { recursive: true, force: true }));
  t.mock.timers.enable({ apis: ['Date'], now: 1767225600000 });
  const url = saveThemeImage(userDataPath, new Uint8Array([1, 2, 3]).buffer);
  assert.equal(url, 'local-resource://custom_themes/theme-1767225600000.webp');
  assert.deepEqual(readdirSync(userDataPath, { recursive: true }).sort(), ['custom_themes', join('custom_themes', 'theme-1767225600000.webp')]);
  assert.deepEqual([...readFileSync(join(userDataPath, 'custom_themes', 'theme-1767225600000.webp'))], [1, 2, 3]);
});

test('the screens hand over the image alone', () => {
  const electron = readFileSync(new URL('../src/main/custom-themes/electron.ts', import.meta.url), 'utf8');
  const [, parameters] = electron.match(/ipcMain\.handle\('save-image', async \(_, ([^)]*)\)/);
  assert.equal(parameters, 'image: ArrayBuffer');
});
