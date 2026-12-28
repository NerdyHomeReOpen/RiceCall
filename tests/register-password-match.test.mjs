import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { test } from 'node:test';
import { act, createElement } from 'react';

import { Node, document } from './dom-stubs.mjs';

const noop = () => {};

globalThis.registerCalls = [];

const STUBS = {
  'next/dynamic': `import { createElement } from ${JSON.stringify(import.meta.resolve('react'))}; export default (loader) => { let Component; loader().then((module) => { Component = module.default ?? module; }); return (props) => (Component ? createElement(Component, props) : null); };`,
  'react-i18next': `export const useTranslation = () => ({ t: (key) => key });`,
  '@/main/ipc': `export const auth = { register: async (...args) => { globalThis.registerCalls.push(args); return { ok: true, message: '' }; } }; export const systemSettings = { locale: { get: () => 'zh-TW' } };`,
  '@/actions': `export const openAlertDialog = () => {};`,
  '@/utils/show-failure': `export const showFailure = () => {};`,
};

registerHooks({
  resolve: (specifier, context, nextResolve) => (STUBS[specifier] ? { url: `stub:${specifier}`, format: 'module', shortCircuit: true } : nextResolve(specifier, context)),
  load: (url, context, nextLoad) => {
    if (url.startsWith('stub:')) return { format: 'module', source: STUBS[url.slice('stub:'.length)], shortCircuit: true };
    if (url.endsWith('.css')) return { format: 'module', source: '', shortCircuit: true };
    return nextLoad(url, context);
  },
});

const { createRoot } = await import('react-dom/client');
const { default: RegisterPage } = await import('@/components/views/pages/register');
await new Promise((resolve) => setImmediate(resolve));

const textOf = (node) => node.childNodes.map(textOf).join('') || node.nodeValue || node.textContent || '';

async function show(t) {
  const container = document.body.appendChild(new Node(1, 'DIV'));
  const root = createRoot(container);
  await act(async () => root.render(createElement(RegisterPage, { isVisible: true, onBackToLoginButtonClick: noop })));

  t.after(async () => {
    await act(async () => root.unmount());
    document.body.removeChild(container);
  });

  const write = (name, value) =>
    act(async () => {
      const field = container.find((node) => node.attributes?.name === name || node.name === name);
      field.type ||= 'text';
      field.value = value;
      field.dispatch('input');
    });

  const button = () => container.find((node) => node.nodeName === 'BUTTON');
  const buttonDisabled = () => {
    const { disabled, attributes } = button();
    return disabled === true || Object.hasOwn(attributes, 'disabled');
  };
  const fill = async () => {
    await write('account', 'alice');
    await write('password', 'password1');
    await write('confirmPassword', 'password1');
    await write('email', 'alice@example.com');
    await write('username', 'Alice');
  };

  return { container, write, button, buttonDisabled, fill };
}

test('changing the password rechecks a filled confirmation and disables registration', async (t) => {
  const page = await show(t);
  await page.fill();
  assert.equal(page.buttonDisabled(), false);

  await page.write('password', 'password2');
  assert.match(textOf(page.container), /passwords-do-not-match/);
  assert.equal(page.buttonDisabled(), true);

  await page.write('confirmPassword', 'password2');
  assert.doesNotMatch(textOf(page.container), /passwords-do-not-match/);
  assert.equal(page.buttonDisabled(), false);
});

test('changing the password before the confirmation is filled does not report a mismatch', async (t) => {
  const page = await show(t);
  await page.write('password', 'password1');

  assert.doesNotMatch(textOf(page.container), /passwords-do-not-match/);
});
