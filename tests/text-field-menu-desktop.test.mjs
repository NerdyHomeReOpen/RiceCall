import assert from 'node:assert/strict';
import { test } from 'node:test';

import { startApp } from './main-process-stubs.mjs';

const EVERYTHING = { canCut: true, canCopy: true, canPaste: true, canDelete: true, canSelectAll: true };

// Right-clicks in a window and returns what its page is told.
function rightClick({ clipboard, mainWindow }, { formats = ['text/plain'], editFlags = {}, frame, ...params } = {}) {
  const { webContents } = mainWindow;
  const told = [];
  webContents.send = (...message) => void told.push(message);
  clipboard.formats = formats;
  webContents.emit('context-menu', {}, { x: 5, y: 6, isEditable: true, frame: frame ?? webContents.mainFrame, editFlags: { ...EVERYTHING, ...editFlags }, ...params });
  return told;
}

test('a right click in a text field tells its window where and what the field can do', async (t) => {
  const app = await startApp(t);
  assert.deepEqual(rightClick(app), [['text-field-menu', { x: 5, y: 6, canCut: true, canCopy: true, canPaste: true, canDelete: true }]]);
  const [[, inPassword]] = rightClick(app, { editFlags: { canCut: false, canCopy: false } });
  assert.deepEqual([inPassword.canCut, inPassword.canCopy, inPassword.canDelete], [false, false, true]);
});

test('only text can be pasted', async (t) => {
  const app = await startApp(t);
  const canPaste = (formats) => rightClick(app, { formats })[0][1].canPaste;
  assert.equal(canPaste(['text/plain', 'text/html']), true);
  for (const formats of [[], ['image/png'], ['text/uri-list', 'image/png']]) assert.equal(canPaste(formats), false, formats.join());
});

test('there is no such menu outside text fields, nor in the pages of others inside the App', async (t) => {
  const app = await startApp(t);
  assert.deepEqual(rightClick(app, { isEditable: false }), []);
  assert.deepEqual(rightClick(app, { frame: { url: 'https://example.com' } }), []);
});

test('the login window and the small windows have it too', async (t) => {
  const app = await startApp(t);
  for (const window of app.windows()) assert.equal(rightClick({ ...app, mainWindow: window }).length, 1);
  assert.equal(rightClick({ ...app, mainWindow: await app.createPopup('aboutUs', 'aboutUs') }).length, 1);
});

test('the page can have its text field edited, and nothing else', async (t) => {
  const { ipc } = await startApp(t);
  const done = [];
  const sender = Object.fromEntries(['cut', 'copy', 'paste', 'delete', 'selectAll', 'reload'].map((name) => [name, () => done.push(name)]));
  for (const command of ['cut', 'copy', 'paste', 'delete', 'selectAll', 'reload', 'constructor']) ipc.emit('edit-text', { sender }, command);
  assert.deepEqual(done, ['cut', 'copy', 'paste', 'delete', 'selectAll']);
});
