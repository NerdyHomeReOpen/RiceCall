import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';

import { startApp } from './main-process-stubs.mjs';

const QUIT_TIMEOUT_MS = 2_000;

const WAYS_OUT = {
  'the close button and the menu of the main window': (app) => app.ipc.emit('exit', {}),
  'the tray menu': (app) =>
    app
      .tray()
      .menu.find((item) => item.id === 'exit')
      .click(),
  'closing the login window': (app) => app.authWindow.close(),
  'the button of the update window': (app) => app.ipc.emit('app-update-quit', {}),
  'closing the update window at startup': async (app) => (await app.openStartupUpdate()).close(),
  'Cmd+Q': (app) => app.app.quit(),
};

const quit = WAYS_OUT['the tray menu'];
const count = (app, event) => app.events.filter((name) => name === event).length;

for (const [name, leave] of Object.entries(WAYS_OUT)) {
  test(`quitting waits until Main Service knows and Discord is cleared: ${name}`, async (t) => {
    const app = await startApp(t);
    await leave(app);
    await app.settle();
    assert.deepEqual([...app.events].sort(), ['discord cleared', 'discord told', 'exit', 'server knows', 'server told']);
    assert.equal(app.events.at(-1), 'exit');
  });
}

test('the windows and the tray icon disappear before Main Service answers', async (t) => {
  const app = await startApp(t, { server: 'silent' });
  assert.ok(app.windows().some((window) => window.isShown));
  quit(app);
  await app.settle();
  assert.ok(app.windows().every((window) => !window.isShown));
  assert.equal(app.tray(), null);
  assert.equal(count(app, 'exit'), 0);
});

for (const silent of ['server', 'discord']) {
  test(`quitting does not wait longer than the limit for an answer: ${silent}`, async (t) => {
    const app = await startApp(t, { [silent]: 'silent' });
    quit(app);
    await app.wait(QUIT_TIMEOUT_MS - 1);
    assert.equal(count(app, 'exit'), 0);
    await app.wait(1);
    assert.equal(count(app, 'exit'), 1);
  });
}

test('a server that never answered still sees the connection closed by the App', async (t) => {
  const app = await startApp(t, { server: 'silent' });
  quit(app);
  await app.wait(QUIT_TIMEOUT_MS);
  assert.deepEqual(app.events.slice(-2), ['socket closed', 'exit']);
});

for (const [name, options] of [
  ['nobody is logged in', { isLoggedIn: false }],
  ['the connection is already lost', { server: 'unreachable' }],
  ['Discord refuses', { discord: 'fails' }],
]) {
  test(`quitting does not wait when ${name}`, async (t) => {
    const app = await startApp(t, options);
    quit(app);
    await app.settle();
    assert.equal(app.events.at(-1), 'exit');
  });
}

test('a failure while quitting does not leave the App running without windows', async (t) => {
  const app = await startApp(t);

  app.tray().destroy = () => {
    throw new Error('Tray is destroyed');
  };

  await assert.rejects(async () => await app.quitApp(), /Tray is destroyed/);
  assert.equal(app.events.at(-1), 'exit');
});

test('quitting again while the App is quitting changes nothing', async (t) => {
  const app = await startApp(t, { server: 'silent' });
  quit(app);
  for (const way of ['Cmd+Q', 'closing the login window', 'the close button and the menu of the main window']) WAYS_OUT[way](app);
  await app.settle();
  assert.deepEqual(app.events, ['server told', 'discord told', 'discord cleared']);
  await app.wait(QUIT_TIMEOUT_MS * 2);
  assert.equal(count(app, 'exit'), 1);
  assert.equal(count(app, 'quit'), 0);
});

test('opening the App again while it is quitting starts it anew', async (t) => {
  const app = await startApp(t, { server: 'silent' });
  quit(app);
  app.app.emit('second-instance', {}, []);
  await app.wait(QUIT_TIMEOUT_MS);
  assert.equal(count(app, 'relaunch'), 1);
  assert.ok(app.windows().every((window) => !window.isShown));
});

// The installer waits for the App to end, and Electron installs the macOS update from its own quit.
test('an update that is being installed quits at once and is not held back', async (t) => {
  const app = await startApp(t, { server: 'silent', discord: 'silent' });
  app.ipc.emit('app-update-start-required', {});
  await app.settle();
  assert.deepEqual(app.events, ['installer started', 'server told', 'socket closed', 'discord told', 'quit']);
  app.authWindow.close();
  assert.equal(app.events.at(-1), 'exit');
});

// app.exit() skips before-quit, so a call anywhere else leaves the user online until the connection times out.
test('only quitApp ends the App', () => {
  const directory = fileURLToPath(new URL('../src/main/', import.meta.url));

  const callers = readdirSync(directory, { recursive: true })
    .filter((file) => /\.(ts|js)$/.test(file))
    .flatMap((file) => [...readFileSync(join(directory, file), 'utf8').matchAll(/\b(?:app|process)\.exit\(/g)].map(() => file.replaceAll('\\', '/')));

  assert.deepEqual(callers, ['electron.ts']);
});
