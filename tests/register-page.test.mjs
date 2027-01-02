import assert from 'node:assert/strict';
import { test } from 'node:test';
import { act, createElement } from 'react';

import { document } from './dom-stubs.mjs';
import { calls, draw } from './window-stubs.mjs';

const { default: RegisterPage } = await import('@/components/views/pages/register');
const MISMATCH = 'passwords-do-not-match';
const PASSWORD = 'secretOne1';
const OTHER_PASSWORD = 'secretTwo2';

// The answer of Main Service. `null`: it does not answer.
let answer = null;

let registered = [];

window.ipcRenderer.register = async (data) => {
  registered.push(data);
  return answer ?? (await new Promise(() => {}));
};

async function openRegisterPage(t) {
  answer = { ok: true, message: 'message:register-success' };
  registered = [];
  document.activeElement = null;
  const page = await draw(t, createElement(RegisterPage, { isVisible: true, onBackToLoginButtonClick: () => {} }));

  // The page is loaded on its own, after the first drawing.
  for (let i = 0; i < 20 && !page.withText('register-now').length; i++) await act(async () => await new Promise((resolve) => setImmediate(resolve)));

  const button = () => page.withText('register-now')[0];

  return {
    ...page,
    canPress: () => !!button() && !('disabled' in button().attributes),
    register: () => page.click(button()),
    // The field with the cursor.
    cursor: () => document.activeElement?.name ?? null,
    leave: (name) =>
      act(async () => {
        const [field] = page.all((node) => (node.attributes.name ?? node.name) === name);
        field.dispatch('focusout');
      }),
    isMismatched: () => page.withText(MISMATCH).length > 0,
    fill: async (values) => {
      for (const [name, value] of Object.entries({ account: 'account1', email: 'a@example.com', name: 'Somebody', ...values })) await page.write(name, value);
    },
  };
}

const EMPTY_ERRORS = ['please-input-account', 'please-input-password', 'please-input-password-again', 'please-input-email', 'please-input-nickname'];

test('without any text every field says what is missing, and the cursor goes to the first one', async (t) => {
  const page = await openRegisterPage(t);
  const errors = () => EMPTY_ERRORS.filter((error) => page.withText(error).length);
  assert.deepEqual([page.canPress(), errors()], [true, []]);
  await page.register();
  assert.deepEqual([page.canPress(), errors(), page.cursor(), registered], [true, EMPTY_ERRORS, 'account', []]);
});

for (const [name, value, error] of [
  ['account', 'a', 'account-min-length'],
  ['password', 'short', 'password-min-length'],
  ['email', 'somebody', 'email-invalid-format'],
  ['email', 'some..body@example.com', 'email-invalid-format'],
  ['email', `${'a'.repeat(250)}@example.com`, 'email-invalid-format'],
  ['name', ' ', 'please-input-nickname'],
]) {
  test(`the cursor goes to the field "${name}" when only that one is wrong`, async (t) => {
    const page = await openRegisterPage(t);
    await page.fill({ password: PASSWORD, confirmPassword: name === 'password' ? value : PASSWORD, [name]: value });
    await page.register();
    assert.deepEqual([page.canPress(), page.withText(error).length, page.cursor(), registered], [true, 1, name, []]);
  });
}

test('the cursor goes to the upper one of two wrong fields', async (t) => {
  const page = await openRegisterPage(t);
  await page.fill({ password: PASSWORD, confirmPassword: OTHER_PASSWORD, email: 'somebody' });
  await page.register();
  assert.deepEqual([page.isMismatched(), page.withText('email-invalid-format').length, page.cursor(), registered], [true, 1, 'confirmPassword', []]);
});

test('the account is made once, and the button is gone until Main Service answers', async (t) => {
  const page = await openRegisterPage(t);
  answer = null;
  await page.fill({ password: PASSWORD, confirmPassword: PASSWORD });
  await page.register();

  assert.deepEqual(
    registered.map(({ account, password, email, name }) => [account, password, email, name]),
    [['account1', PASSWORD, 'a@example.com', 'Somebody']],
  );

  assert.deepEqual([page.canPress(), page.cursor()], [false, null]);
});

test('another password after both were the same has to be repeated before the account can be made', async (t) => {
  const page = await openRegisterPage(t);
  await page.fill({ password: PASSWORD, confirmPassword: PASSWORD });
  assert.equal(page.isMismatched(), false);
  await page.write('password', OTHER_PASSWORD);
  assert.equal(page.isMismatched(), true);
  await page.register();
  assert.deepEqual([page.cursor(), registered], ['confirmPassword', []]);
  await page.leave('password');
  assert.equal(page.isMismatched(), true);
});

for (const [how, name, value] of [
  ['the password goes back', 'password', PASSWORD],
  ['the repeated one follows', 'confirmPassword', OTHER_PASSWORD],
]) {
  test(`the account can be made again when ${how}`, async (t) => {
    const page = await openRegisterPage(t);
    await page.fill({ password: PASSWORD, confirmPassword: PASSWORD });
    await page.write('password', OTHER_PASSWORD);
    await page.write(name, value);
    assert.equal(page.isMismatched(), false);
    await page.register();

    assert.deepEqual(
      registered.map(({ password }) => password),
      [value],
    );

    assert.deepEqual(calls.opened, ['dialogAlert']);
  });
}

test('nothing is said about the repeated password before there is one', async (t) => {
  const page = await openRegisterPage(t);
  await page.write('password', PASSWORD);
  await page.leave('password');
  await page.write('password', OTHER_PASSWORD);
  assert.equal(page.isMismatched(), false);
});

test('the spaces around the account and the name are not sent, as they do not count when the two are checked', async (t) => {
  const page = await openRegisterPage(t);
  await page.fill({ account: ' account1 ', name: ' Somebody ', password: PASSWORD, confirmPassword: PASSWORD });
  await page.register();

  assert.deepEqual(
    registered.map(({ account, name }) => [account, name]),
    [['account1', 'Somebody']],
  );
});
