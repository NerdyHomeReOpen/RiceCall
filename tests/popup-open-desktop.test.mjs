// The desktop App opens a window at once and gives it what it was asked for. The window reads the rest by itself.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { LOADED_POPUPS, createSlowService } from './loaded-popup-cases.mjs';
import { startApp } from './main-process-stubs.mjs';

const TOKEN = `head.${btoa(JSON.stringify({ userId: 'me' }))}.sign`;

async function openDesktop(t, options) {
  const service = createSlowService();
  const app = await startApp(t, { token: TOKEN, fetch: service.fetch, ...options });
  const created = [];
  app.app.on('web-contents-created', () => created.push(app.windows().at(-1)));

  const read = (id) => {
    const event = {};
    app.ipc.emit(`get-initial-data?id=${id}`, event);
    return event.returnValue;
  };

  return {
    ...app,
    service,
    // How many windows have been opened since the start, also when they are gone.
    countOpened: () => created.length,
    open: (type, { id = type, request = LOADED_POPUPS[type].request, shouldForce } = {}) => app.ipc.emit('open-popup', {}, type, id, request, shouldForce),
    close: (id) => app.ipc.emit('close-popup', {}, id),
    ids: () => Object.keys(app.popups()),
    read,
  };
}

for (const [type, { request }] of Object.entries(LOADED_POPUPS)) {
  test(`${type} opens at once with what it was asked for, and the main process reads nothing for it`, async (t) => {
    const desktop = await openDesktop(t);
    desktop.open(type);
    await desktop.settle();
    assert.deepEqual([desktop.ids(), desktop.countOpened(), desktop.read(type)], [[type], 1, request]);
    assert.deepEqual(desktop.service.asked, []);
  });
}

test('a window that was closed is gone with what it was opened with', async (t) => {
  const desktop = await openDesktop(t);
  desktop.open('userInfo');
  await desktop.settle();
  desktop.close('userInfo');
  await desktop.settle();
  assert.deepEqual([desktop.ids(), desktop.countOpened(), desktop.read('userInfo')], [[], 1, undefined]);
});

test('a logout closes the windows', async (t) => {
  const desktop = await openDesktop(t);
  for (const type of ['userInfo', 'serverSetting']) desktop.open(type);
  await desktop.settle();
  await desktop.logout();
  assert.deepEqual([desktop.ids(), desktop.countOpened()], [[], 2]);
});

test('two presses leave one window', async (t) => {
  const desktop = await openDesktop(t);
  for (let i = 0; i < 2; i++) desktop.open('userInfo');
  await desktop.settle();
  assert.deepEqual([desktop.ids(), desktop.countOpened()], [['userInfo'], 2]);
});

test('a window of the installed App loads its own page and no other', async (t) => {
  const desktop = await openDesktop(t, { isPackaged: true });
  const loaded = [];
  globalThis.mainProcessStubs.electron.BrowserWindow.prototype.loadURL = async (url) => void loaded.push(url);
  for (const type of ['userInfo', 'searchUser']) desktop.open(type, { request: { targetId: 'other' } });
  await desktop.settle();
  assert.deepEqual(loaded, ['app://-/popup.html?type=userInfo&id=userInfo', 'app://-/popup.html?type=searchUser&id=searchUser']);
});

for (const isPackaged of [true, false]) {
  test(`a window that is replaced or closed while its page loads is no error, any other page that does not load is one: ${isPackaged ? 'installed' : 'development'}`, async (t) => {
    const desktop = await openDesktop(t, { isPackaged });
    const { BrowserWindow } = globalThis.mainProcessStubs.electron;
    const failures = [];

    // As in Electron: the load of a window that is destroyed ends with an error.
    BrowserWindow.prototype.loadURL = function (url) {
      return new Promise((_, reject) => {
        const fail = () => reject(new Error(`ERR_FAILED (-2) loading '${url}'`));
        this.once('closed', fail);
        failures.push(fail);
      });
    };

    const errors = () => console.error.mock.calls.map(({ arguments: parts }) => parts.join(' ')).filter((line) => line.includes('ERR_FAILED'));
    for (let i = 0; i < 2; i++) desktop.open('userInfo');
    await desktop.settle();
    desktop.close('userInfo');
    await desktop.settle();
    assert.deepEqual([failures.length, errors()], [2, []]);
    desktop.open('userInfo');
    await desktop.settle();
    failures.at(-1)();
    await desktop.settle();
    assert.equal(errors().length, 1);
    assert.match(errors()[0], /Loading the page of userInfo failed/);
  });
}

test('a window for another person has the ID of that one', async (t) => {
  const desktop = await openDesktop(t);
  for (const receiverId of ['first', 'second']) desktop.open('applyFriend', { request: { senderId: 'me', receiverId } });
  await desktop.settle();
  assert.deepEqual(desktop.read('applyFriend'), { senderId: 'me', receiverId: 'second' });
});

test('windows for two people have the ID of their own', async (t) => {
  const desktop = await openDesktop(t);
  for (const targetId of ['first', 'second']) desktop.open('userInfo', { id: `userInfo-${targetId}`, request: { targetId } });
  await desktop.settle();
  for (const targetId of ['first', 'second']) assert.deepEqual(desktop.read(`userInfo-${targetId}`), { targetId });
});

test('a window that is only brought forward keeps what it was opened with', async (t) => {
  const desktop = await openDesktop(t);
  desktop.open('userInfo');
  await desktop.settle();
  desktop.open('userInfo', { request: { targetId: 'somebody' }, shouldForce: false });
  await desktop.settle();
  assert.deepEqual([desktop.countOpened(), desktop.read('userInfo')], [1, { targetId: 'other' }]);
});

test('a window comes up without the keyboard, and it flashes', async (t) => {
  const desktop = await openDesktop(t);
  desktop.open('userInfo');
  await desktop.settle();
  const window = desktop.popups().userInfo;
  const shownBy = [];
  for (const method of ['show', 'showInactive', 'focus', 'flashFrame']) window[method] = () => void shownBy.push(method);
  await desktop.tellDrawn(window);
  assert.deepEqual(shownBy, ['showInactive', 'flashFrame']);
});

test('the settings opened from the tray take the keyboard', async (t) => {
  const desktop = await openDesktop(t);

  desktop
    .tray()
    .menu.find((item) => item.id === 'system-setting')
    .click();

  await desktop.settle();
  const window = desktop.popups().systemSetting;
  let isFocused = false;
  window.focus = () => void (isFocused = true);
  await desktop.tellDrawn(window);
  assert.equal(isFocused, true);
});
