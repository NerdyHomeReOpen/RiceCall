import assert from 'node:assert/strict';
import { mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, test } from 'node:test';

import { startApp } from './main-process-stubs.mjs';

const STRINGS = {
  'zh-TW': {
    'app.json': { 'app-update-downloaded-in-background': '已下載 {{version}}', 'select-record-save-path': '選擇資料夾' },
    'system.json': { exit: '結束程式' },
  },
  'en-US': {
    'app.json': { 'app-update-downloaded-in-background': 'Version {{version}} is downloaded', 'select-record-save-path': 'Choose a folder' },
    'system.json': { exit: 'Exit' },
  },
};

// StaticJson as the main process sees it. A language in `held` is only sent when the test says so.
function createHost() {
  const host = { isOnline: true, requested: [], held: {} };

  host.fetch = async (url) => {
    const { origin, pathname } = new URL(url);
    if (origin !== 'https://docs.example') return Response.json({});
    host.requested.push(pathname);
    if (!host.isOnline) throw new TypeError('fetch failed');
    if (pathname === '/manifest.json') return Response.json({ version: 'v1' });
    const [, , locale, file] = pathname.split('/');
    await host.held[locale];
    return Response.json(STRINGS[locale][file] ?? {});
  };

  return host;
}

let folder = '';

beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), 'ricecall-locale-'));
  process.env.DOCS_BASE_DEV_URL = process.env.DOCS_BASE_URL = 'https://docs.example';
});

afterEach(() => {
  rmSync(folder, { recursive: true, force: true });
  delete process.env.DOCS_BASE_URL;
  delete process.env.DOCS_BASE_DEV_URL;
});

const ENGLISH = { locale: 'en-US', namespace: 'system' };
const exitLabel = (app) => app.tray().menu.find(({ id }) => id === 'exit').label;

for (const locale of ['en-US', 'zh-TW']) {
  test(`the tray speaks the chosen language as soon as the App starts: ${locale}`, async (t) => {
    const app = await startApp(t, { stored: { locale }, folder, fetch: createHost().fetch });
    assert.equal(exitLabel(app), STRINGS[locale]['system.json'].exit);
  });
}

test('without a choice the tray speaks the language of the system', async (t) => {
  const app = await startApp(t, { folder, fetch: createHost().fetch });
  assert.equal(exitLabel(app), '結束程式');
});

test('the hint about an update and the window that picks a folder for records speak the chosen language', async (t) => {
  const app = await startApp(t, { stored: { locale: 'en-US' }, folder, fetch: createHost().fetch });
  app.ipc.emit('check-for-updates');
  await app.settle();
  const event = {};
  app.ipc.emit('get-initial-data?id=dialogInfo', event);
  assert.equal(event.returnValue.text, 'Version 0.6.0 is downloaded');
  const asked = [];
  app.dialog.showOpenDialog = async (options) => asked.push(options.title) && { canceled: true, filePaths: [] };
  await app.invoke('select-record-save-path');
  assert.deepEqual(asked, ['Choose a folder']);
});

test('the menu of the tray is drawn again once the strings of a new language are there', async (t) => {
  const host = createHost();
  const app = await startApp(t, { stored: { locale: 'zh-TW' }, folder, fetch: host.fetch });
  let send;
  host.held['en-US'] = new Promise((resolve) => (send = resolve));
  const before = app.tray().menu;
  app.ipc.emit('set-locale', {}, 'en-US');
  await app.settle();
  assert.equal(app.stored('locale'), 'en-US');
  assert.ok(app.mainWindow.sent.includes('locale'));
  assert.equal(app.tray().menu, before);
  send();
  for (let i = 0; i < 20 && app.tray().menu === before; i++) await app.settle();
  assert.equal(exitLabel(app), 'Exit');
});

test('offline the App starts with the strings of the last run, for the tray and for its windows', async (t) => {
  const host = createHost();
  await startApp(t, { stored: { locale: 'en-US' }, folder, fetch: host.fetch });
  t.mock.timers.reset();
  assert.ok(readdirSync(join(folder, 'i18n-cache')).includes(`${encodeURIComponent('i18n-cache:en-US:system')}.dat`));
  Object.assign(host, { isOnline: false, requested: [] });
  const app = await startApp(t, { stored: { locale: 'en-US' }, folder, fetch: host.fetch });
  assert.equal(exitLabel(app), 'Exit');
  assert.deepEqual(await app.invoke('fetch-strings', ENGLISH), { ok: true, data: STRINGS['en-US']['system.json'] });
  assert.deepEqual(host.requested, ['/manifest.json']);
});

test('the App opens offline with nothing kept, and its windows get the strings once they can be read', async (t) => {
  const host = createHost();
  host.isOnline = false;
  const app = await startApp(t, { stored: { locale: 'en-US' }, folder, fetch: host.fetch });
  assert.ok(app.mainWindow);
  assert.equal((await app.invoke('fetch-strings', ENGLISH)).ok, false);
  host.isOnline = true;
  assert.deepEqual(await app.invoke('fetch-strings', ENGLISH), { ok: true, data: STRINGS['en-US']['system.json'] });
});

test('a window gets the strings that the main process has read, without another download', async (t) => {
  const host = createHost();
  const app = await startApp(t, { stored: { locale: 'en-US' }, folder, fetch: host.fetch });
  const count = host.requested.length;
  assert.deepEqual(await app.invoke('fetch-strings', ENGLISH), { ok: true, data: STRINGS['en-US']['system.json'] });
  assert.equal(host.requested.length, count);
});
