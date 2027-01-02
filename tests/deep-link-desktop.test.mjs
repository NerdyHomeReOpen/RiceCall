// An invitation link opens the App or comes to the open one. The main process keeps it until the page of a user who is logged in and connected asks for it.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { startApp } from './main-process-stubs.mjs';

const linkTo = (serverDisplayId) => `ricecall://join?serverDisplayId=${serverDisplayId}`;
const openLink = (app, serverDisplayId) => app.app.emit('open-url', { preventDefault: () => {} }, linkTo(serverDisplayId));

// What the page is told when it asks.
function take(app) {
  const event = {};
  app.ipc.emit('take-deep-link', event);
  return event.returnValue;
}

test('the page is told that a link waits, and gets it once', async (t) => {
  const app = await startApp(t);
  const heard = [];
  app.mainWindow.hear = (...message) => void heard.push(message);
  openLink(app, '20000001');
  assert.deepEqual(heard, [['deep-link-waiting']]);
  assert.deepEqual([take(app), take(app)], ['20000001', null]);
});

test('only the last link counts', async (t) => {
  const app = await startApp(t);
  openLink(app, '20000001');
  app.app.emit('second-instance', {}, ['RiceCall', linkTo('20000002')]);
  assert.deepEqual([take(app), take(app)], ['20000002', null]);
});

test('the link that opened the App on Windows and Linux waits for the login', async (t) => {
  const app = await startApp(t, { isLoggedIn: false, args: [linkTo('20000001')] });
  app.login();
  assert.equal(take(app), '20000001');
});

test('a link that nobody has followed is gone after a logout', async (t) => {
  const app = await startApp(t);
  openLink(app, '20000001');
  await app.logout();
  app.login();
  assert.equal(take(app), null);
});

test('an App that is opened with a link while it quits starts anew with that link', async (t) => {
  const app = await startApp(t, { args: [linkTo('20000001')] });
  void app.quitApp();
  app.app.emit('second-instance', {}, ['RiceCall', linkTo('20000002')]);
  assert.deepEqual(app.app.relaunchedWith, { args: [linkTo('20000002')] });
});
