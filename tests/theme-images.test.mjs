import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

const { findThemeImage, saveThemeImage } = await import('@/main/custom-themes/images');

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
  assert.equal(parameters, 'image: Uint8Array');
});

test('local-resource serves the saved theme images', (t) => {
  const userDataPath = mkdtempSync(join(tmpdir(), 'theme-images-'));
  t.after(() => rmSync(userDataPath, { recursive: true, force: true }));
  const url = saveThemeImage(userDataPath, new Uint8Array([1, 2, 3]).buffer);
  assert.deepEqual([...readFileSync(findThemeImage(userDataPath, url))], [1, 2, 3]);
});

test('local-resource serves nothing but theme images', () => {
  const others = [
    'other/theme-1.webp',
    'custom_themes',
    'custom_themes/',
    'custom_themes/notes.txt',
    'custom_themes/other/theme-1.webp',
    'custom_themes/theme-1.webp?a=1',
    'custom_themes/../config.json',
    'custom_themes/..%2Fconfig.json',
    'custom_themes/theme-1.webp/../../config.json',
    'custom_themes/..%5Cconfig.json',
  ];

  for (const address of others) assert.equal(findThemeImage('/data', `local-resource://${address}`), null, address);
  assert.equal(findThemeImage('/data', 'https://custom_themes/theme-1.webp'), null);
});

// Showing an image needs no more than these, checked in Electron 39 from http://localhost and app://. The theme window reads the colours before it saves the image.
test('local-resource has only the privileges images need', () => {
  const main = readFileSync(new URL('../src/main/electron.ts', import.meta.url), 'utf8');
  const [, privileges] = main.match(/scheme: 'local-resource', privileges: \{([^}]*)\}/);
  assert.equal(privileges.trim(), 'secure: true, standard: true');
});

// The cropper answers with the bytes themselves, so taking a part of them leaves nothing to save.
test('the theme popup saves what the cropper answers', () => {
  const popup = readFileSync(new URL('../src/components/views/popups/change-theme/index.tsx', import.meta.url), 'utf8');
  const [, answer, body] = popup.match(/openImageCropper\([^;]*?async \((\w+)\) => \{([\s\S]*?)saveImage\(/);
  assert.equal(popup.match(/saveImage\(([^)]*)\)/)[1], answer);
  assert.doesNotMatch(body, /\.buffer/);
});

test('an image is saved from an ArrayBuffer and from a Uint8Array', (t) => {
  const userDataPath = mkdtempSync(join(tmpdir(), 'theme-images-'));
  t.after(() => rmSync(userDataPath, { recursive: true, force: true }));

  for (const image of [new Uint8Array([1, 2, 3]), new Uint8Array([1, 2, 3]).buffer]) {
    assert.deepEqual([...readFileSync(findThemeImage(userDataPath, saveThemeImage(userDataPath, image)))], [1, 2, 3]);
  }
});
