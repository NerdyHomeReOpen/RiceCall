import assert from 'node:assert/strict';
import { test } from 'node:test';
import { act, createElement } from 'react';

import { calls, draw } from './window-stubs.mjs';

const { default: RegisterPage } = await import('@/components/views/pages/register');
const MISMATCH = 'passwords-do-not-match';
const PASSWORD = 'secretOne1';
const OTHER_PASSWORD = 'secretTwo2';

let registered = [];

window.ipcRenderer.register = async (data) => {
  registered.push(data);
  return { ok: true, message: 'message:register-success' };
};

async function openRegisterPage(t) {
  registered = [];
  const page = await draw(t, createElement(RegisterPage, { isVisible: true, onBackToLoginButtonClick: () => {} }));

  // The page is loaded on its own, after the first drawing.
  for (let i = 0; i < 20 && !page.withText('register').length; i++) await act(async () => await new Promise((resolve) => setImmediate(resolve)));

  const button = () => page.withText('register')[0];

  return {
    ...page,
    canRegister: () => !button().disabled && !('disabled' in button().attributes),
    register: () => page.click(button()),
    leave: (name) =>
      act(async () => {
        const [field] = page.all((node) => (node.attributes.name ?? node.name) === name);
        field.dispatch('focusout');
      }),
    isMismatched: () => page.withText(MISMATCH).length > 0,
    fill: async (values) => {
      for (const [name, value] of Object.entries({ account: 'account1', email: 'a@example.com', username: 'Somebody', ...values })) await page.write(name, value);
    },
  };
}

test('another password after both were the same has to be repeated before the account can be made', async (t) => {
  const page = await openRegisterPage(t);
  await page.fill({ password: PASSWORD, confirmPassword: PASSWORD });
  assert.deepEqual([page.isMismatched(), page.canRegister()], [false, true]);
  await page.write('password', OTHER_PASSWORD);
  assert.deepEqual([page.isMismatched(), page.canRegister()], [true, false]);
  await page.register();
  assert.deepEqual(registered, []);
  await page.leave('password');
  assert.deepEqual([page.isMismatched(), page.canRegister()], [true, false]);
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
    assert.deepEqual([page.isMismatched(), page.canRegister()], [false, true]);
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
  assert.deepEqual([page.isMismatched(), page.canRegister()], [false, false]);
});
