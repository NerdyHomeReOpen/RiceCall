// The web version opens a popup at once and fills it when Main Service has answered.
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { test } from 'node:test';
import { act, createElement } from 'react';

import { Node, document } from './dom-stubs.mjs';
import { FAILURES, LOADED_POPUPS, createSlowService, replyWithNothing, user } from './loaded-popup-cases.mjs';
import { markup } from './markup.mjs';

const noop = () => {};

// These need a real browser.
const STUBS = {
  '@tiptap/react': `export * from "${import.meta.resolve('@tiptap/react')}"; export const useEditor = () => null; export const EditorContent = () => null;`,
  'next/image': 'export default () => null;',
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

Object.assign(navigator, { mediaDevices: { enumerateDevices: async () => [], addEventListener: noop, removeEventListener: noop } });
globalThis.Image = class {};
Node.prototype.scrollTo = noop;

const { createRoot } = await import('react-dom/client');
const { Provider } = await import('react-redux');
const web = await import('@/main/web');
const ipc = await import('@/main/ipc');
const { onApiFailure } = await import('@/api/failure-events');
const { setToken } = await import('@/api');
const { store } = await import('@/store');
const { POPUP_TITLE_KEYS } = await import('@/configs/popup');
const { default: ContextMenuProvider } = await import('@/providers/ContextMenu');
const { default: InAppPopupProvider } = await import('@/providers/InAppPopup');
const { default: SoundPlayerProvider } = await import('@/providers/SoundPlayer');

// The bundler resolves the one require of the App, which picks the web version.
globalThis.require = () => web;

const settle = async () => {
  for (let i = 0; i < 10; i++) await new Promise((resolve) => setImmediate(resolve));
};

async function openPage(t) {
  for (const method of ['log', 'info', 'warn', 'error']) t.mock.method(console, method, noop);
  t.mock.timers.enable({ apis: ['setTimeout', 'setInterval'] });
  const service = createSlowService();
  t.mock.method(globalThis, 'fetch', service.fetch);
  setToken('token');
  t.mock.method(localStorage, 'getItem', (key) => (key === 'auto-login-token' ? JSON.stringify('token') : null));
  const ended = [];
  t.after(onApiFailure((failure) => void ended.push(failure.message)));
  const container = document.body.appendChild(new Node(1, 'DIV'));
  const root = createRoot(container);
  const children = [ContextMenuProvider, SoundPlayerProvider].reduceRight((child, Wrapper) => createElement(Wrapper, null, child), createElement(InAppPopupProvider));
  await act(async () => root.render(createElement(Provider, { store }, children)));

  t.after(async () => {
    await act(async () => root.unmount());
    document.body.removeChild(container);
  });

  const popups = () => {
    const found = [];
    container.find((node) => void (node.attributes['data-popup-id'] && found.push(node)));
    return found;
  };

  const popup = (id) => popups().find((node) => node.attributes['data-popup-id'] === id);
  const perform = (run) => act(async () => void (await run(), await settle()));
  const textOf = (node) => node.childNodes.map(textOf).join('') || node.nodeValue || node.textContent || '';

  return {
    service,
    ended,
    perform,
    popup,
    ids: () => popups().map((node) => node.attributes['data-popup-id']),
    text: (id) => textOf(popup(id)),
    body: (id) => markup(popup(id).childNodes.at(-1)),
    isEmpty: (id) => markup(popup(id).childNodes.at(-1)) === '<DIV class="popup-wrapper"><DIV class="popup-body"></DIV></DIV>',
    open: (type, { id = type, request = LOADED_POPUPS[type].request, shouldForce } = {}) => perform(() => void ipc.popup.open(type, id, request, shouldForce)),
    // As it was before: the popup opens with everything it shows.
    openWithData: (type, id, data) => perform(() => web.createPopup(type, id, data)),
    closeWithCross: (id) =>
      perform(() =>
        popup(id)
          .find((node) => node.attributes?.class?.includes('Button_Close.png'))
          .dispatch('click'),
      ),
    answerAll: (reply) =>
      act(async () => {
        for (let i = 0; i < 12; i++) {
          await settle();
          service.reply(reply);
          await settle();
          t.mock.timers.tick(5_000);
        }
      }),
  };
}

for (const [type, { request, data }] of Object.entries(LOADED_POPUPS)) {
  test(`${type} opens at once and shows the same as ever once its data is there`, async (t) => {
    const page = await openPage(t);
    await page.open(type);
    assert.deepEqual(page.ids(), [type]);
    assert.equal(page.text(type), POPUP_TITLE_KEYS[type]);
    assert.equal(page.isEmpty(type), true);
    const element = page.popup(type);
    const { style } = element;
    const place = [style.top, style.left, style.width, style.height];
    await page.answerAll();
    assert.equal(page.popup(type), element);
    assert.deepEqual([style.top, style.left, style.width, style.height], place);
    await page.openWithData(type, 'direct', { ...data, ...request, systemSettings: web.getSettings() });
    assert.equal(page.body(type), page.body('direct'));
    assert.equal(page.isEmpty(type), false);
  });
}

for (const [name, { reply, message }] of Object.entries(FAILURES)) {
  test(`a popup stays empty after ${name}, and the reason is given once`, async (t) => {
    const page = await openPage(t);
    const opened = [];
    const { eventEmitter } = await import('@/main/event');
    const listener = (type) => void opened.push(type);
    eventEmitter.on('open-popup', listener);
    t.after(() => eventEmitter.off('open-popup', listener));

    // This one asks two questions at once.
    await page.open('userInfo');

    await page.answerAll(reply);
    assert.equal(page.isEmpty('userInfo'), true);
    assert.deepEqual(opened, message ? ['userInfo', 'dialogError'] : ['userInfo']);

    if (message) assert.match(page.text('dialogError'), new RegExp(message));
    else assert.ok(page.ended.includes('message:login-required'));

    await page.closeWithCross('userInfo');
    assert.deepEqual(page.ids(), message ? ['dialogError'] : []);
  });
}

test('a popup says when its record is not there, and reads again when it is opened again', async (t) => {
  const page = await openPage(t);
  await page.open('userInfo');
  await page.answerAll(replyWithNothing);
  assert.equal(page.isEmpty('userInfo'), true);
  assert.match(page.text('dialogError'), /message:user-not-found/);
  await page.closeWithCross('dialogError');
  await page.closeWithCross('userInfo');
  await page.open('userInfo');
  await page.answerAll();
  assert.match(page.text('userInfo'), /Name of other/);
});

for (const [name, reply] of [
  ['the data', undefined],
  ['a refusal', FAILURES['an error of the server'].reply],
]) {
  test(`a popup that was closed does not come back with ${name}`, async (t) => {
    const page = await openPage(t);
    await page.open('userInfo');
    await page.closeWithCross('userInfo');
    await page.answerAll(reply);
    assert.deepEqual(page.ids(), []);
  });
}

test('two presses leave one popup with its data', async (t) => {
  const page = await openPage(t);

  await page.perform(() => {
    for (let i = 0; i < 2; i++) void ipc.popup.open('userInfo', 'userInfo', { targetId: 'other' });
  });

  await page.answerAll();
  assert.deepEqual(page.ids(), ['userInfo']);
  assert.match(page.text('userInfo'), /Name of other/);
});

test('a popup for another person never shows the one before, whichever answer comes last', async (t) => {
  const page = await openPage(t);
  for (const receiverId of ['first', 'second']) await page.open('applyFriend', { request: { senderId: 'me', receiverId } });
  const isAbout = (userId) => (question) => Object.values(question.query).includes(userId);
  for (const userId of ['second', 'first']) await page.perform(() => void page.service.reply(undefined, isAbout(userId)));
  assert.match(page.text('applyFriend'), new RegExp(user('second').name));
  assert.doesNotMatch(page.text('applyFriend'), new RegExp(user('first').name));
});

test('popups for two people get their own data', async (t) => {
  const page = await openPage(t);
  for (const targetId of ['first', 'second']) await page.open('userInfo', { id: `userInfo-${targetId}`, request: { targetId } });
  await page.answerAll();
  for (const targetId of ['first', 'second']) assert.match(page.text(`userInfo-${targetId}`), new RegExp(user(targetId).name));
});

test('a popup that is only brought forward reads nothing again', async (t) => {
  const page = await openPage(t);
  await page.open('userInfo');
  const count = page.service.asked.length;
  await page.open('userInfo', { shouldForce: false });
  await page.answerAll();
  assert.equal(page.service.asked.length, count);
  assert.match(page.text('userInfo'), /Name of other/);
});

test('the order of the popups stays when one of them gets its data', async (t) => {
  const page = await openPage(t);
  await page.open('serverSetting');
  await page.open('userInfo');
  const isOnTop = (id, other) => Number(page.popup(id).style.zIndex) > Number(page.popup(other).style.zIndex);
  assert.equal(isOnTop('userInfo', 'serverSetting'), true);
  page.popup('serverSetting').style.zIndex = String(Number(page.popup('userInfo').style.zIndex) + 1);
  await page.answerAll();
  assert.equal(isOnTop('serverSetting', 'userInfo'), true);
});

for (const [name, reply] of [
  ['while it is empty', null],
  ['after its data could not be read', FAILURES['an error of the server'].reply],
]) {
  test(`a question is over without an answer when its popup is closed ${name}`, async (t) => {
    const page = await openPage(t);
    let isOver = false;
    let runs = 0;
    await page.perform(() => void ipc.popup.ask({ type: 'serverApp', id: 'serverApp', initialData: LOADED_POPUPS.serverApp.request }, () => runs++).then(() => (isOver = true)));
    if (reply) await page.answerAll(reply);
    assert.equal(isOver, false);
    await page.closeWithCross('serverApp');
    assert.deepEqual([isOver, runs], [true, 0]);
  });
}
