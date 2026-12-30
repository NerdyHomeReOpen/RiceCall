// The diagnosis of the connection asks the main window for the voice server, tests it, and says so when there is none.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { act, createElement } from 'react';

import { startApp } from './main-process-stubs.mjs';
import { draw, tell } from './window-stubs.mjs';

const { default: NetworkDiagnosis } = await import('@/components/views/popups/network-diagnosis');
const REPORT = { diagnosis: [] };

// The icons of the four steps, from left to right.
const colours = (page) =>
  page.all((node) => node.attributes?.class?.includes('w-[40px] h-[40px]')).map((node) => node.attributes.class.match(/text-(status-success|text-warning|text-link|text-color-quaternary)/)[1]);

async function openDiagnosis(t) {
  const tested = [];

  const own = {
    getEnv: () => ({ MAIN_SERVICE_URL: 'https://api.example', MAIN_SERVICE_WS_URL: 'wss://api.example' }),
    runNetworkDiagnosis: async ({ domains }) => {
      tested.push(domains);
      return REPORT;
    },
  };

  const before = Object.fromEntries(Object.keys(own).map((name) => [name, window.ipcRenderer[name]]));
  Object.assign(window.ipcRenderer, own);
  t.after(() => void Object.assign(window.ipcRenderer, before));
  const page = await draw(t, createElement(NetworkDiagnosis, { id: 'networkDiagnosis' }));
  await page.click(page.withText('start-test')[0]);
  return { ...page, tested };
}

test('the voice server that the main window names is tested', async (t) => {
  const page = await openDiagnosis(t);
  await tell('sfu-diagnosis-response', { ip: '203.0.113.7', port: 40000 });
  await act(async () => {});
  assert.deepEqual(page.tested, [['api.example'], ['203.0.113.7']]);
  assert.deepEqual(colours(page), Array(4).fill('status-success'));
});

test('without a voice server its test counts as failed', async (t) => {
  const page = await openDiagnosis(t);
  await tell('sfu-diagnosis-response', null);
  assert.deepEqual(page.tested, [['api.example']]);
  assert.deepEqual(colours(page).slice(2), ['text-warning', 'text-warning']);
});

test('desktop: the answer of the main window reaches the diagnosis as it is', async (t) => {
  const app = await startApp(t);
  const heard = [];
  for (const window of app.windows()) window.hear = (...message) => void heard.push(message);
  const address = { ip: '203.0.113.7', port: 40000 };
  app.ipc.emit('sfu-diagnosis-response', {}, address);
  app.ipc.emit('sfu-diagnosis-response', {}, null);

  assert.deepEqual(
    new Set(heard.map((message) => JSON.stringify(message))),
    new Set(
      [
        ['sfu-diagnosis-response', address],
        ['sfu-diagnosis-response', null],
      ].map((message) => JSON.stringify(message)),
    ),
  );
});
