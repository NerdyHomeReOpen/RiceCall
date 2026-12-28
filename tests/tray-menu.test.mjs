import assert from 'node:assert/strict';
import { test } from 'node:test';

import { startApp } from './main-process-stubs.mjs';

const itemOf = (app, id) => app.tray().menu.find((item) => item.id === id);

const outline = (app) =>
  app
    .tray()
    .menu.map((item) => (item.type === 'separator' ? '|' : item.enabled === false ? `(${item.id})` : item.id))
    .join(' ');

const TOKEN = `head.${btoa(JSON.stringify({ userId: 'me' }))}.sign`;

test('the menu of the tray, with what needs a login unavailable without one', async (t) => {
  const app = await startApp(t, { isLoggedIn: false });
  assert.equal(outline(app), 'open-main-window | (system-setting) | about-ricecall official-website | (logout) exit');
  app.login();
  assert.equal(outline(app), 'open-main-window | system-setting | about-ricecall official-website | logout exit');
});

for (const [name, leave] of Object.entries({ hidden: (window) => window.hide(), minimized: (window) => window.minimize() })) {
  test(`the tray opens the settings and the window about the App while the main window is ${name}`, async (t) => {
    const app = await startApp(t, { token: TOKEN, fetch: async (url) => Response.json({ data: { address: `${url}` } }) });
    leave(app.mainWindow);

    for (const [id, popup] of Object.entries({ 'system-setting': 'systemSetting', 'about-ricecall': 'aboutUs' })) {
      itemOf(app, id).click();
      await app.settle();
      const window = app.popups()[popup];
      assert.ok(window, popup);
      let isFocused = false;
      window.focus = () => void (isFocused = true);
      window.hide();
      window.emit('ready-to-show');
      assert.deepEqual([window.isVisible(), isFocused], [true, true]);
    }

    assert.equal(name === 'hidden' ? app.mainWindow.isVisible() : !app.mainWindow.isMinimized(), false);
  });
}

test('the tray opens the website in the browser, and only a web address', async (t) => {
  const before = process.env.WEBSITE_PUBLIC_URL;
  t.after(() => (before === undefined ? delete process.env.WEBSITE_PUBLIC_URL : (process.env.WEBSITE_PUBLIC_URL = before)));

  for (const [address, opened] of [
    ['https://website.example', ['https://website.example']],
    ['file:///etc/hosts', []],
  ]) {
    process.env.WEBSITE_PUBLIC_URL = address;
    const app = await startApp(t);
    itemOf(app, 'official-website').click();
    assert.deepEqual(app.openedLinks, opened);
    t.mock.timers.reset();
  }
});
