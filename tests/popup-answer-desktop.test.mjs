import assert from 'node:assert/strict';
import { test } from 'node:test';

import { connect } from './desktop-window-stubs.mjs';
import { startApp } from './main-process-stubs.mjs';

const TOKEN = `head.${btoa(JSON.stringify({ userId: 'me' }))}.sign`;
const PICTURE = new Blob(['picture']);

globalThis.createImageBitmap = async () => ({ close: () => {} });

// The main window and a few popups that stay open, with what the user does in the popups that ask something.
async function openDesktop(t, options) {
  const app = await startApp(t, { token: TOKEN, ...options });
  const main = await connect(app, app.mainWindow);

  const press = async (id, act) => {
    const popup = app.popups()[id];
    const window = await connect(app, popup);
    act(window, popup);
    await app.settle();
  };

  return {
    app,
    main,
    open: async (type) => await connect(app, await app.createPopup(type, type)),
    confirm: async (id, data) =>
      await press(id, ({ ipc }) => {
        ipc.popup.submit(id, data);
        ipc.popup.close(id);
      }),
    cancel: async (id) => await press(id, ({ ipc }) => ipc.popup.close(id)),
    closeWithCross: async (id) => await press(id, (_, popup) => popup.close()),
  };
}

const LEAVE = ['cancel', 'closeWithCross'];

for (const leave of LEAVE) {
  test(`an action refused with ${leave} does not run when a notice of another window is confirmed`, async (t) => {
    const desktop = await openDesktop(t);
    const chat = await desktop.open('directMessage');

    for (const [asking, noticing] of [
      [desktop.main, chat],
      [chat, desktop.main],
    ]) {
      let runs = 0;
      asking.actions.openAlertDialog('delete the channel?', {}, () => runs++);
      await desktop.app.settle();
      await desktop[leave]('dialogAlert');
      noticing.actions.openAlertDialog('the picture is too large', {}, () => {});
      await desktop.app.settle();
      await desktop.confirm('dialogAlert');
      assert.equal(runs, 0);
    }
  });

  test(`an action refused with ${leave} does not run when a notice of the main process is confirmed`, async (t) => {
    const desktop = await openDesktop(t);

    for (const [id, open] of Object.entries({
      dialogAlert: ({ actions }, run) => actions.openAlertDialog('sure?', {}, run),
      dialogError: ({ actions }, run) => actions.openErrorDialog(new Error('wrong'), run),
    })) {
      let runs = 0;
      open(desktop.main, () => runs++);
      await desktop.app.settle();
      await desktop[leave](id);
      await desktop.app.createPopup(id, id, { message: 'message:version-too-low' });
      await desktop.confirm(id);
      assert.equal(runs, 0, id);
    }
  });
}

test('a question that is confirmed runs its action once, also when it is asked again', async (t) => {
  const desktop = await openDesktop(t);
  const runs = [];

  for (const name of ['first', 'second']) {
    desktop.main.actions.openAlertDialog('sure?', {}, () => runs.push(name));
    await desktop.app.settle();
    await desktop.confirm('dialogAlert');
  }

  assert.deepEqual(runs, ['first', 'second']);
});

test('a question that is replaced by one of another window never runs its action', async (t) => {
  const desktop = await openDesktop(t);
  const chat = await desktop.open('directMessage');
  const runs = [];
  desktop.main.actions.openAlertDialog('delete the channel?', {}, () => runs.push('delete'));
  await desktop.app.settle();
  chat.actions.openAlertDialog('block the friend?', {}, () => runs.push('block'));
  await desktop.app.settle();
  await desktop.confirm('dialogAlert');
  assert.deepEqual(runs, ['block']);
});

test('a cut picture reaches only the window that asked for it, while others that had one cut are still open', async (t) => {
  const desktop = await openDesktop(t);
  const pictures = {};
  const windows = Object.fromEntries(await Promise.all(['serverSetting', 'changeTheme', 'userInfo'].map(async (type) => [type, await desktop.open(type)])));

  const cut = async (type, picture) => {
    await windows[type].actions.openImageCropper(PICTURE, (data) => void (pictures[type] = [...data]));
    await desktop.app.settle();
    await desktop.confirm('imageCropper', new Uint8Array([picture]));
  };

  await cut('serverSetting', 1);
  await cut('changeTheme', 2);
  await cut('userInfo', 3);
  assert.deepEqual(pictures, { serverSetting: [1], changeTheme: [2], userInfo: [3] });
  await cut('changeTheme', 4);
  assert.deepEqual(pictures, { serverSetting: [1], changeTheme: [4], userInfo: [3] });
});

test('when two windows ask at the same time, the answer belongs to the one that asked last, whichever data comes first', async (t) => {
  const waiting = [];

  const fetch = async (url) => {
    if (!`${url}`.includes('/server?')) return Response.json({});
    await new Promise((resolve) => waiting.push(resolve));
    return Response.json({ data: { serverId: 'server' } });
  };

  const desktop = await openDesktop(t, { fetch });
  const other = await desktop.open('directMessage');
  const runs = [];
  desktop.main.actions.openServerApp('me', 'server', (action) => runs.push(['main window', action]));
  await desktop.app.settle();
  other.actions.openServerApp('me', 'server', (action) => runs.push(['other window', action]));
  await desktop.app.settle();
  const [first, second] = waiting;
  second();
  await desktop.app.settle();
  first();
  await desktop.app.settle();
  await desktop.confirm('serverApp', 'openShowFrame');
  assert.deepEqual(runs, [['other window', 'openShowFrame']]);
});

for (const leave of LEAVE) {
  test(`asking is over once the popup is gone after ${leave}`, async (t) => {
    const desktop = await openDesktop(t);
    let runs = 0;
    const asked = desktop.main.ipc.popup.ask({ type: 'dialogAlert', id: 'dialogAlert', initialData: { message: 'sure?' } }, () => runs++);
    await desktop.app.settle();
    await desktop[leave]('dialogAlert');
    await asked;
    assert.equal(runs, 0);
  });
}

for (const [name, fetch] of [
  ['while its data is still being read', () => new Promise(() => {})],
  ['after its data could not be read', async () => Response.json({ message: 'message:internal-server-error' }, { status: 500 })],
]) {
  test(`asking is over once the empty popup is closed ${name}`, async (t) => {
    const desktop = await openDesktop(t, { fetch });
    let runs = 0;
    let isOver = false;
    const asked = desktop.main.ipc.popup.ask({ type: 'serverApp', id: 'serverApp', initialData: { userId: 'me', serverId: 'server' } }, () => runs++).then(() => (isOver = true));
    await desktop.app.settle();
    assert.deepEqual([!!desktop.app.popups().serverApp, isOver], [true, false]);
    await desktop.closeWithCross('serverApp');
    await asked;
    assert.equal(runs, 0);
  });
}

test('two questions asked in the same moment: the first is over, the second gets the answer', async (t) => {
  const desktop = await openDesktop(t);
  const runs = [];
  const ask = async (name) => await desktop.main.ipc.popup.ask({ type: 'dialogAlert', id: 'dialogAlert', initialData: { message: name } }, () => runs.push(name));
  const first = ask('first');
  const second = ask('second');
  await first;
  await desktop.app.settle();
  await desktop.confirm('dialogAlert');
  await second;
  assert.deepEqual(runs, ['second']);
});

test('the password of a channel reaches the one who asked for it, once', async (t) => {
  const desktop = await openDesktop(t);
  const passwords = [];
  desktop.main.actions.openChannelPassword('channel', (password) => passwords.push(password));
  await desktop.app.settle();
  await desktop.confirm('channelPassword', 'secret');
  assert.deepEqual(passwords, ['secret']);
});
