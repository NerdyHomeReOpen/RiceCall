// The page of a desktop window: empty with the usual header until its data is there, then what the popup shows.
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { test } from 'node:test';
import { createElement } from 'react';

import { LOADED_POPUPS } from './loaded-popup-cases.mjs';
import { markup } from './markup.mjs';
import { calls, draw, tell } from './window-stubs.mjs';

const REACT = import.meta.resolve('react');
const DYNAMIC = `import { createElement, use } from "${REACT}"; export default (load) => { const loaded = load(); return (props) => createElement(use(loaded), props); };`;

registerHooks({
  resolve: (specifier, context, nextResolve) => (specifier === 'next/dynamic' ? { url: 'page-stub:dynamic', format: 'module', shortCircuit: true } : nextResolve(specifier, context)),
  load: (url, context, nextLoad) => (url === 'page-stub:dynamic' ? { format: 'module', source: DYNAMIC, shortCircuit: true } : nextLoad(url, context)),
});

const ipc = await import('@/main/ipc');
const { default: PopupPage } = await import('@/app/popup/page');
const { default: SoundPlayerProvider } = await import('@/providers/SoundPlayer');
const { buildPopup } = await import('@/components/views/popups/popup-registry');
const { POPUP_TITLE_KEYS } = await import('@/configs/popup');
const withSound = (element) => createElement(SoundPlayerProvider, null, element);

async function openPage(t, type, data = null) {
  window.location.search = `?type=${type}&id=${type}`;
  window.ipcRenderer.getInitialData = () => data;
  window.ipcRenderer.getStoreState = () => null;
  const page = await draw(t, withSound(createElement(PopupPage)));

  // The frame of the window, and in it the header and what the popup shows.
  const frame = () => page.all((node) => node.attributes.class?.split(' ').includes('popup-frame'))[0];

  return {
    ...page,
    parts: () => frame().childNodes,
    body: () => markup(frame().childNodes.at(-1)),
    fill: async (loaded) => {
      data = loaded;
      await tell('initial-data-ready');
    },
  };
}

for (const [type, { request, data }] of Object.entries(LOADED_POPUPS)) {
  const loaded = { ...data, ...request, systemSettings: {} };

  test(`${type} is empty with its header, and shows the same as ever once its data is there`, async (t) => {
    const page = await openPage(t, type);
    assert.equal(page.parts().length, 2);
    assert.equal(page.text(), POPUP_TITLE_KEYS[type]);
    assert.equal(page.body(), '<DIV class="popup-wrapper"><DIV class="popup-body"></DIV></DIV>');
    await page.fill(loaded);
    const direct = await draw(t, withSound(buildPopup(type, { type, data: loaded }).node()));
    assert.equal(page.body(), markup(direct.all((node) => node.attributes.class)[0]));
    assert.equal(page.parts().length, ['userInfo', 'directMessage'].includes(type) ? 1 : 2);
  });
}

test('an empty window can be closed', async (t) => {
  const page = await openPage(t, 'userInfo');
  await page.click(page.all((node) => node.attributes.class?.includes('Button_Close.png'))[0]);
  assert.deepEqual(calls.closed, ['userInfo']);
});

test('a window gets its data once, however often it is told that the data is there', async () => {
  const data = { nickname: 'Nick' };
  let current = null;
  window.ipcRenderer.getInitialData = () => current;
  const got = [];
  const stop = ipc.initialData.onReceive('editNickname', (received) => got.push(received));
  current = data;
  for (let i = 0; i < 2; i++) await tell('initial-data-ready');
  assert.deepEqual(got, [null, data]);
  stop();
});

test('a window whose data was there before its page asked keeps what is typed', async (t) => {
  const page = await openPage(t, 'editNickname', { ...LOADED_POPUPS.editNickname.data, ...LOADED_POPUPS.editNickname.request });
  await page.write('nickname', 'Typed');
  const field = page.field('nickname');
  await page.fill({ ...LOADED_POPUPS.editNickname.data, ...LOADED_POPUPS.editNickname.request });
  assert.equal(page.field('nickname'), field);
  assert.equal(field.value, 'Typed');
});

test('a private chat that was maximized while it was empty shows the button to restore it', async (t) => {
  window.ipcRenderer.getIsWindowMaximized = () => true;
  t.after(() => void delete window.ipcRenderer.getIsWindowMaximized);
  const page = await openPage(t, 'directMessage');
  await page.fill({ ...LOADED_POPUPS.directMessage.data, ...LOADED_POPUPS.directMessage.request });
  assert.equal(page.all((node) => node.attributes.class?.includes('icon_Restore.png')).length, 1);
});
