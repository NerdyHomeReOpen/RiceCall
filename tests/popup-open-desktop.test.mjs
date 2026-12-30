// The desktop App opens a window at once and fills it when Main Service has answered.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { FAILURES, LOADED_POPUPS, createSlowService, replyWithNothing, user } from './loaded-popup-cases.mjs';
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
    message: () => app.popups().dialogError && read('dialogError').message,
    hints: (id) => app.popups()[id].sent.filter((channel) => channel === 'initial-data-ready').length,
    // Until nothing is asked any more, through the pauses between the attempts of a request.
    answerAll: async (reply) => {
      for (let i = 0; i < 12; i++) {
        await app.settle();
        service.reply(reply);
        await app.wait(5_000);
      }
    },
  };
}

test('the cases are all popups that read something', async () => {
  const { hasLoader } = await import('@/main/popup/initial-data-loader');
  const { POPUP_CONFIGS } = await import('@/configs/popup');
  assert.deepEqual(Object.keys(POPUP_CONFIGS).filter(hasLoader).sort(), Object.keys(LOADED_POPUPS).sort());
});

for (const [type, { request, data }] of Object.entries(LOADED_POPUPS)) {
  test(`${type} opens at once and gets its data later`, async (t) => {
    const desktop = await openDesktop(t);
    desktop.open(type);
    await desktop.settle();
    assert.deepEqual(desktop.ids(), [type]);
    assert.equal(desktop.read(type), null);
    const window = desktop.popups()[type];
    await desktop.answerAll();
    assert.equal(desktop.popups()[type], window);
    const { systemSettings, ...shown } = desktop.read(type);
    assert.equal(typeof systemSettings.isAutoLoginEnabled, 'boolean');
    assert.deepEqual(shown, JSON.parse(JSON.stringify({ ...data, ...request })));
    assert.deepEqual([desktop.countOpened(), desktop.hints(type)], [1, 1]);
  });
}

for (const [name, { reply, message }] of Object.entries(FAILURES)) {
  for (const type of ['userInfo', 'serverSetting', 'editNickname']) {
    test(`${type} stays empty after ${name}, and the reason is given once`, async (t) => {
      const desktop = await openDesktop(t);
      desktop.open(type);
      await desktop.answerAll(reply);

      // The end of the session closes everything and leads to the login screen.
      if (!message) {
        assert.deepEqual([desktop.ids(), desktop.countOpened(), desktop.authWindow.isShown], [[], 1, true]);
        return;
      }

      assert.deepEqual([desktop.ids(), desktop.countOpened()], [[type, 'dialogError'], 2]);
      assert.deepEqual([desktop.read(type), desktop.message()], [null, message]);
      desktop.close(type);
      assert.deepEqual(desktop.ids(), ['dialogError']);
    });
  }
}

for (const [type, { missing }] of Object.entries(LOADED_POPUPS).filter(([, popup]) => popup.missing)) {
  test(`${type} says ${missing} when its record is not there`, async (t) => {
    const desktop = await openDesktop(t);
    desktop.open(type);
    await desktop.answerAll(replyWithNothing);
    assert.deepEqual([desktop.read(type), desktop.message(), desktop.countOpened()], [null, missing, 2]);
  });
}

test('a reason that is given in another place gets no dialog as well', async (t) => {
  const desktop = await openDesktop(t);
  desktop.open('userInfo');
  await desktop.answerAll(() => Response.json({ message: 'message:version-too-low' }, { status: 400 }));
  assert.deepEqual([desktop.ids().includes('userInfo'), desktop.message()], [true, undefined]);
  assert.equal(desktop.ids().length, 2);
});

test('an empty window that is closed and opened again reads again', async (t) => {
  const desktop = await openDesktop(t);
  desktop.open('editNickname');
  await desktop.answerAll(FAILURES['an error of the server'].reply);
  desktop.close('editNickname');
  desktop.open('editNickname');
  await desktop.answerAll();
  assert.equal(desktop.read('editNickname').member.userId, 'me');
});

for (const [name, reply] of [
  ['the data', undefined],
  ['a refusal', FAILURES['an error of the server'].reply],
]) {
  test(`a window that was closed does not come back with ${name}`, async (t) => {
    const desktop = await openDesktop(t);
    desktop.open('userInfo');
    await desktop.settle();
    desktop.close('userInfo');
    await desktop.answerAll(reply);
    assert.deepEqual([desktop.ids(), desktop.countOpened()], [[], 1]);
  });

  test(`after a logout nothing opens with ${name}`, async (t) => {
    const desktop = await openDesktop(t);
    for (const type of ['userInfo', 'serverSetting']) desktop.open(type);
    await desktop.settle();
    await desktop.logout();
    await desktop.answerAll(reply);
    assert.deepEqual([desktop.ids(), desktop.countOpened()], [[], 2]);
  });
}

test('two presses leave one window with its data', async (t) => {
  const desktop = await openDesktop(t);
  for (let i = 0; i < 2; i++) desktop.open('userInfo');
  await desktop.answerAll();
  assert.deepEqual(desktop.ids(), ['userInfo']);
  assert.equal(desktop.read('userInfo').target.userId, 'other');
  assert.equal(desktop.hints('userInfo'), 1);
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

test('two presses give the reason once', async (t) => {
  const desktop = await openDesktop(t);
  for (let i = 0; i < 2; i++) desktop.open('userInfo');
  await desktop.answerAll(FAILURES['an error of the server'].reply);
  assert.deepEqual([desktop.ids(), desktop.countOpened()], [['userInfo', 'dialogError'], 3]);
});

test('a window for another person never shows the one before, whichever answer comes last', async (t) => {
  const desktop = await openDesktop(t);
  for (const receiverId of ['first', 'second']) desktop.open('applyFriend', { request: { senderId: 'me', receiverId } });
  await desktop.settle();
  const isAbout = (userId) => (question) => Object.values(question.query).includes(userId);
  desktop.service.reply(undefined, isAbout('second'));
  await desktop.settle();
  assert.deepEqual(desktop.read('applyFriend').receiver, user('second'));
  desktop.service.reply(undefined, isAbout('first'));
  await desktop.settle();
  assert.deepEqual(desktop.read('applyFriend').receiver, user('second'));
  assert.equal(desktop.hints('applyFriend'), 1);
});

test('windows for two people get their own data', async (t) => {
  const desktop = await openDesktop(t);
  for (const targetId of ['first', 'second']) desktop.open('userInfo', { id: `userInfo-${targetId}`, request: { targetId } });
  await desktop.answerAll();
  for (const targetId of ['first', 'second']) assert.equal(desktop.read(`userInfo-${targetId}`).target.userId, targetId);
});

test('a window that is only brought forward reads nothing again and keeps its data', async (t) => {
  const desktop = await openDesktop(t);
  desktop.open('userInfo');
  await desktop.settle();
  const count = desktop.service.asked.length;
  desktop.open('userInfo', { shouldForce: false });
  await desktop.answerAll();
  desktop.open('userInfo', { shouldForce: false });
  await desktop.answerAll();
  assert.deepEqual([desktop.service.asked.length, desktop.countOpened()], [count, 1]);
  assert.equal(desktop.read('userInfo').target.userId, 'other');
});

test('an empty window comes up like any other: without the keyboard, and it flashes', async (t) => {
  const desktop = await openDesktop(t);
  desktop.open('userInfo');
  await desktop.settle();
  const window = desktop.popups().userInfo;
  const shownBy = [];
  for (const method of ['show', 'showInactive', 'focus', 'flashFrame']) window[method] = () => void shownBy.push(method);
  window.emit('ready-to-show');
  await desktop.answerAll();
  assert.deepEqual(shownBy, ['showInactive', 'flashFrame']);
});

test('the settings opened from the tray take the keyboard while they are still empty', async (t) => {
  const desktop = await openDesktop(t);

  desktop
    .tray()
    .menu.find((item) => item.id === 'system-setting')
    .click();

  await desktop.settle();
  const window = desktop.popups().systemSetting;
  let isFocused = false;
  window.focus = () => void (isFocused = true);
  window.emit('ready-to-show');
  assert.deepEqual([isFocused, desktop.read('systemSetting')], [true, null]);
});
