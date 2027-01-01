// The page of a desktop window: it shows what the window is about as soon as it has loaded, and reads by itself what the App does not have.
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { test } from 'node:test';
import { act, createElement } from 'react';

import { LOADED_POPUPS, createSlowService } from './loaded-popup-cases.mjs';
import { checkLoadedPopups } from './loaded-popup-checks.mjs';
import { calls, draw } from './window-stubs.mjs';

const REACT = import.meta.resolve('react');
const DYNAMIC = `import { createElement, use } from "${REACT}"; export default (load) => { const loaded = load(); return (props) => createElement(use(loaded), props); };`;

registerHooks({
  resolve: (specifier, context, nextResolve) => (specifier === 'next/dynamic' ? { url: 'page-stub:dynamic', format: 'module', shortCircuit: true } : nextResolve(specifier, context)),
  load: (url, context, nextLoad) => (url === 'page-stub:dynamic' ? { format: 'module', source: DYNAMIC, shortCircuit: true } : nextLoad(url, context)),
});

// The main process asks Main Service for the windows.
const requests = await import('@/main/api/requests');

const { default: PopupPage } = await import('@/app/popup/page');
const { default: SoundPlayerProvider } = await import('@/providers/SoundPlayer');

Object.assign(window.ipcRenderer, Object.fromEntries(Object.entries(requests).filter(([name]) => name.startsWith('fetch'))));
window.ipcRenderer.getEnv = () => ({ MAIN_SERVICE_URL: 'https://api.example', WEBSITE_PUBLIC_URL: 'https://website.example' });

const settle = async () => {
  for (let i = 0; i < 10; i++) await new Promise((resolve) => setImmediate(resolve));
};

async function openPage(t, type, data) {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const service = createSlowService();
  t.mock.method(globalThis, 'fetch', service.fetch);
  window.location.search = `?type=${type}&id=${type}`;
  Object.assign(window.ipcRenderer, { getInitialData: () => data, getStoreState: () => null, getSystemSettings: () => ({ fontSize: 13 }) });
  const page = await draw(t, createElement(SoundPlayerProvider, null, createElement(PopupPage)));
  await act(settle);

  return {
    ...page,
    service,
    // The frame of the window, with the header and what the window shows.
    root: () => page.all((node) => node.attributes.class?.split(' ').includes('popup-frame'))[0],
    sent: () => calls.sent,
    dialogs: () => calls.opened.filter((opened) => opened.startsWith('dialog')),
    // Until nothing is asked any more, through the pauses between the attempts of a request.
    answerAll: async (reply) => {
      for (let i = 0; i < 12; i++) {
        await act(async () => {
          await settle();
          service.reply(reply);
          await settle();
          t.mock.timers.tick(5_000);
        });
      }
    },
  };
}

checkLoadedPopups('desktop', openPage);

test('a window can be closed before anything is there', async (t) => {
  const page = await openPage(t, 'userInfo', LOADED_POPUPS.userInfo.request);
  await page.click(page.all((node) => node.attributes.class?.includes('btn-close.png'))[0]);
  assert.deepEqual(calls.closed, ['userInfo']);
});

test('the page says once that it has drawn its layout, before any answer is there', async (t) => {
  let count = 0;
  window.ipcRenderer.tellPopupDrawn = () => void count++;
  t.after(() => delete window.ipcRenderer.tellPopupDrawn);
  const page = await openPage(t, 'userInfo', { targetId: 'other' });
  assert.ok(page.root());
  assert.equal(count, 1);
  await page.answerAll();
  assert.equal(count, 1);
});
