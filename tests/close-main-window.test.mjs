// Closing the main window from outside of it: Alt+F4 and the menu in the taskbar do what the button in the window does, as the setting says.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { startApp } from './main-process-stubs.mjs';

const hasEnded = (app) => app.events.includes('exit');

async function start(t, platform, closeToTray) {
  const { platform: before } = process;
  Object.defineProperty(process, 'platform', { value: platform });
  t.after(() => Object.defineProperty(process, 'platform', { value: before }));
  const app = await startApp(t, { stored: { closeToTray } });
  app.mainWindow.show();
  return app;
}

for (const platform of ['win32', 'linux']) {
  test(`${platform}: with "exit" chosen, closing the window ends the App`, async (t) => {
    const app = await start(t, platform, false);
    app.mainWindow.close();
    await app.settle();
    assert.deepEqual([hasEnded(app), app.events.includes('server told')], [true, true]);
  });

  test(`${platform}: with "to the tray" chosen, closing the window only hides it`, async (t) => {
    const app = await start(t, platform, true);
    app.mainWindow.close();
    await app.settle();
    assert.deepEqual([hasEnded(app), app.mainWindow.isShown, app.mainWindow.isDestroyed()], [false, false, false]);
  });
}

for (const closeToTray of [true, false]) {
  test(`macOS: Cmd+W hides the window and Cmd+Q ends the App, whatever is chosen: ${closeToTray ? 'to the tray' : 'exit'}`, async (t) => {
    const app = await start(t, 'darwin', closeToTray);
    app.mainWindow.close();
    await app.settle();
    assert.deepEqual([hasEnded(app), app.mainWindow.isShown], [false, false]);
    app.app.quit();
    await app.settle();
    assert.equal(hasEnded(app), true);
  });
}
