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
    [{ account: 'somebody', password: 'secret', isAutoLoginEnabled: false }],
  );

  assert.deepEqual([page.canPress(), page.cursor()], [false, null]);
  await act(async () => requests[0].resolve({ ok: false, error: { kind: 'network' } }));
  assert.equal(page.canPress(), true);
});

const SAVED = { ann: { rememberAccount: true, isAutoLoginEnabled: false }, ben: { rememberAccount: true, isAutoLoginEnabled: true } };

async function openWithAccounts(t, last = 'ann') {
  let tellAccounts;
  const { listen } = window.ipcRenderer;

  Object.assign(window.ipcRenderer, {
    getAccounts: () => SAVED,
    getAccountPassword: (name) => `password of ${name}`,
    listen: (channel, listener) => {
      if (channel === 'accounts') tellAccounts = listener;
      return listen(channel, listener);
    },
  });

  t.mock.method(localStorage, 'getItem', (key) => (key === 'login-account' ? last : null));
  t.after(() => void Object.assign(window.ipcRenderer, { getAccounts: () => ({}), getAccountPassword: undefined, listen }));
  const page = await openLoginPage(t);
  const form = () => [page.field('account').value, page.field('password').value];
  return { ...page, form, change: (accounts) => act(async () => tellAccounts(accounts)) };
}

test('what was typed stays when the list of accounts changes', async (t) => {
  const page = await openWithAccounts(t);
  assert.deepEqual(page.form(), ['ann', 'password of ann']);
  await page.write('account', 'somebody');
  await page.write('password', 'secret');
  await page.change({ ben: SAVED.ben });
  assert.deepEqual(page.form(), ['somebody', 'secret']);
});

test('the form is empty after the account in it was taken off the list', async (t) => {
  const page = await openWithAccounts(t);
  const removed = [];
  window.ipcRenderer.deleteAccount = (name) => void removed.push(name);
  t.after(() => delete window.ipcRenderer.deleteAccount);
  const crosses = () => page.all((node) => node.attributes.class?.includes('loading_close.png'));
  await page.click(crosses()[1]);
  assert.deepEqual([removed, page.form()], [['ben'], ['ann', 'password of ann']]);
  await page.click(crosses()[0]);

  assert.deepEqual(
    [removed, page.form()],
    [
      ['ben', 'ann'],
      ['', ''],
    ],
  );
});

// The desktop App only hides the login page, and shows it again after a logout.
for (const [name, saved] of [
  ['the saved one', 'saved'],
  ['empty where the computer cannot keep it', ''],
]) {
  test(`after a login of an account to remember, the password is ${name}`, async (t) => {
    const page = await openWithAccounts(t, null);
    Object.assign(window.ipcRenderer, { addAccount: () => {}, getAccountPassword: () => saved });
    t.after(() => delete window.ipcRenderer.addAccount);
    await page.write('account', 'ann');
    await page.write('password', 'secret');
    await page.login();
    await act(async () => requests.at(-1).resolve({ ok: true, data: { token: 'token' } }));
    assert.deepEqual(page.form(), ['ann', saved]);
  });
}

test('after a login of an account that is not to be remembered, the form is empty', async (t) => {
  const page = await openLoginPage(t);
  await page.write('account', 'somebody');
  await page.write('password', 'secret');
  await page.login();
  await act(async () => requests.at(-1).resolve({ ok: true, data: { token: 'token' } }));
  assert.deepEqual([page.field('account').value, page.field('password').value], ['', '']);
});
