import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { test } from 'node:test';
import { act, createElement } from 'react';

import { Node, document } from './dom-stubs.mjs';

const noop = () => {};

globalThis.dialogCalls = [];

const STUBS = {
  '@/main/ipc': 'export const popup = { submit: (...args) => void globalThis.dialogCalls.push(["submit", ...args]), close: (id) => void globalThis.dialogCalls.push(["close", id]) };',
  '@/components/features/markdown-content': 'export default ({ markdownText }) => markdownText;',
};

registerHooks({
  resolve: (specifier, context, nextResolve) => (STUBS[specifier] ? { url: `stub:${specifier}`, format: 'module', shortCircuit: true } : nextResolve(specifier, context)),
  load: (url, context, nextLoad) => {
    if (url.startsWith('stub:')) return { format: 'module', source: STUBS[url.slice('stub:'.length)], shortCircuit: true };
    if (url.endsWith('.css')) return { format: 'module', source: '', shortCircuit: true };
    return nextLoad(url, context);
  },
});

const LOCALES = {
  'zh-TW': {
    app: { 'confirm': '確定', 'cancel': '取消', 'invalid-country': '請選擇有效的國家' },
    system: { 'convert-wav-to-mp3-failed': '轉檔至 MP3 失敗' },
  },
};

window.electronLog = { info: noop, warn: noop, error: noop };

const { createRoot } = await import('react-dom/client');
const { initReactI18next } = await import('react-i18next');
const { default: Dialog } = await import('@/components/views/popups/dialog');
const { startI18n } = await import('@/utils/i18n');

await startI18n('zh-TW', async ({ locale, namespace }) => ({ ok: true, data: LOCALES[locale]?.[namespace] ?? {} }), [initReactI18next]);

const textOf = (node) => node.childNodes.map(textOf).join('') || node.nodeValue || node.textContent || '';

const settle = async () => {
  for (let i = 0; i < 10; i++) await new Promise((resolve) => setImmediate(resolve));
};

async function showDialog(t, props) {
  for (const method of ['log', 'info', 'warn', 'error']) t.mock.method(console, method, noop);
  const container = document.body.appendChild(new Node(1, 'DIV'));
  const root = createRoot(container);

  await act(async () => {
    root.render(createElement(Dialog, { id: 'dialogError', iconType: 'ERROR', ...props }));
    await settle();
  });

  t.after(async () => {
    await act(async () => root.unmount());
    document.body.removeChild(container);
  });

  return { text: textOf(container), button: (label) => container.find((node) => node.attributes?.class === 'button' && textOf(node) === label) };
}

test('a message of the system texts is translated', async (t) => {
  const { text } = await showDialog(t, { error: new Error('system:convert-wav-to-mp3-failed') });
  assert.match(text, /轉檔至 MP3 失敗/);
  assert.doesNotMatch(text, /convert-wav-to-mp3-failed/);
});

test('an invalid country shows its translated app message', async (t) => {
  const { text } = await showDialog(t, { error: new Error('invalid-country') });
  assert.match(text, /請選擇有效的國家/);
  assert.doesNotMatch(text, /invalid-country/);
});

for (const [name, isCancelAnswered, calls] of [
  ['only closes the window', undefined, [['close', 'dialogError']]],
  [
    'answers first when whoever asked wants to know',
    true,
    [
      ['submit', 'dialogError', 'cancel'],
      ['close', 'dialogError'],
    ],
  ],
]) {
  test(`the cancel button ${name}`, async (t) => {
    const { button } = await showDialog(t, { message: 'invalid-country', isCancelAnswered });
    globalThis.dialogCalls.length = 0;

    await act(async () => {
      button('取消').dispatch('click');
      await settle();
    });

    assert.deepEqual(globalThis.dialogCalls, calls);
  });
}
