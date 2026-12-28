import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { act, createElement } from 'react';

import { Node, document } from './dom-stubs.mjs';

const noop = () => {};

const STUBS = {
  '@/main/ipc': 'export const popup = { submit() {}, close() {} };',
  '@/components/features/markdown-content': 'export default ({ markdownText }) => markdownText;',
  'electron': 'export const app = { isPackaged: false }; export const ipcMain = globalThis.recordTest.ipcMain; export const dialog = {};',
  'ffmpeg-static': 'export default "";',
  'fluent-ffmpeg': `
    const handlers = {};
    const chain = {
      audioCodec() { return chain; },
      audioBitrate() { return chain; },
      save() { setTimeout(() => handlers.error?.(new Error('ffmpeg failed')), 0); return chain; },
      on(event, callback) { if (event === 'error') handlers.error = callback; return chain; },
    };
    const ffmpeg = () => chain;
    ffmpeg.setFfmpegPath = () => {};
    export default ffmpeg;
  `,
  '@/main/electron': 'export const createPopup = (...args) => globalThis.recordTest.popups.push(args); export const store = { get: (key) => globalThis.recordTest.store[key] };',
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
const { initI18n } = await import('@/i18n');
const { default: Dialog } = await import('@/components/views/popups/dialog');

await initI18n({
  getManifest: async () => ({ ok: true, data: { version: 'test' } }),
  getLocale: async ({ locale, namespace }) => ({ ok: true, data: { strings: LOCALES[locale]?.[namespace] ?? {}, isMismatched: false } }),
});

const textOf = (node) => node.childNodes.map(textOf).join('') || node.nodeValue || node.textContent || '';

const settle = async () => {
  for (let i = 0; i < 10; i++) await new Promise((resolve) => setImmediate(resolve));
};

async function showDialog(t, error) {
  for (const method of ['log', 'info', 'warn', 'error']) t.mock.method(console, method, noop);
  const container = document.body.appendChild(new Node(1, 'DIV'));
  const root = createRoot(container);

  await act(async () => {
    root.render(createElement(Dialog, { id: 'dialogError', iconType: 'ERROR', error }));
    await settle();
  });

  t.after(async () => {
    await act(async () => root.unmount());
    document.body.removeChild(container);
  });

  return textOf(container);
}

test('a failed MP3 conversion shows the translated system message', async (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'ricecall-record-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const recordTest = { listeners: {}, popups: [], store: { recordSavePath: dir, recordFormat: 'mp3' } };
  recordTest.ipcMain = { on: (channel, listener) => (recordTest.listeners[channel] = listener), handle: noop };
  globalThis.recordTest = recordTest;
  const { registerRecordHandlers } = await import('@/main/record/electron');
  registerRecordHandlers();
  recordTest.listeners['save-record']({}, new Uint8Array([1, 2, 3]).buffer);
  for (let i = 0; i < 10 && !recordTest.popups.length; i++) await new Promise((resolve) => setTimeout(resolve, 10));
  assert.equal(recordTest.popups.length, 1);
  const error = recordTest.popups[0][2].error;
  assert.equal(error.message, 'system:convert-wav-to-mp3-failed');
  const text = await showDialog(t, error);
  assert.match(text, /轉檔至 MP3 失敗/);
  assert.doesNotMatch(text, /convert-wav-to-mp3-failed/);
});

test('an invalid country shows its translated app message', async (t) => {
  const text = await showDialog(t, new Error('invalid-country'));
  assert.match(text, /請選擇有效的國家/);
  assert.doesNotMatch(text, /invalid-country/);
});
