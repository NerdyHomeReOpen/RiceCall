import assert from 'node:assert/strict';
import { test } from 'node:test';
import { act, createElement } from 'react';

import { document } from './dom-stubs.mjs';
import { draw } from './window-stubs.mjs';

const { default: LoginPage } = await import('@/components/views/pages/login');

let requests = [];

window.ipcRenderer.getAccounts = () => ({});
window.ipcRenderer.login = (data) => new Promise((resolve) => requests.push({ data, resolve }));

async function openLoginPage(t) {
  requests = [];
  document.activeElement = null;
  const page = await draw(t, createElement(LoginPage, { isVisible: true, onRegisterButtonClick: () => {}, onChangeEnvironmentButtonClick: () => {} }));
  const button = () => page.withText('login')[0];

  // The page is loaded on its own, after the first drawing.
  for (let i = 0; i < 20 && !button(); i++) await act(async () => await new Promise((resolve) => setImmediate(resolve)));

  const canPress = () => !!button() && !('disabled' in button().attributes);

  return {
    ...page,
    canPress,
    // As the browser does it for a click on the button and for Enter in a field: neither works with a button that cannot be used.
    login: () => act(async () => canPress() && page.all((node) => node.nodeName === 'FORM')[0].dispatch('submit')),
    // The field with the cursor.
    cursor: () => document.activeElement?.name ?? null,
  };
}

for (const [what, values, cursor] of [
  ['nothing', {}, 'account'],
  ['only the password', { password: 'secret' }, 'account'],
  ['only the account', { account: 'somebody' }, 'password'],
]) {
  test(`with ${what} typed the cursor goes to the first empty field`, async (t) => {
    const page = await openLoginPage(t);
    for (const [name, value] of Object.entries(values)) await page.write(name, value);
    assert.equal(page.canPress(), true);
    await page.login();
    assert.deepEqual([page.canPress(), page.cursor(), requests], [true, cursor, []]);
  });
}

test('with both typed the login is sent once, and the button is gone until Main Service answers', async (t) => {
  const page = await openLoginPage(t);
  await page.write('account', 'somebody');
  await page.write('password', 'secret');
  await page.login();
  await page.login();

  assert.deepEqual(
    requests.map(({ data }) => data),
    [{ account: 'somebody', password: 'secret' }],
  );

  assert.deepEqual([page.canPress(), page.cursor()], [false, null]);
  await act(async () => requests[0].resolve({ ok: false, error: { kind: 'network' } }));
  assert.equal(page.canPress(), true);
});
