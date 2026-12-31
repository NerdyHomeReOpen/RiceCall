// The diagnosis of the connection asks the main window for the voice server, tests it, and says so when there is none.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { act, createElement } from 'react';

import { startApp } from './main-process-stubs.mjs';
import { actions, draw, getDefaultUser, store, tell } from './window-stubs.mjs';

const { default: NetworkDiagnosis } = await import('@/components/views/popups/network-diagnosis');
const REPORT = { diagnosis: [] };
const ADDRESSES = { MAIN_SERVICE_URL: 'https://api.example', MAIN_SERVICE_WS_URL: 'wss://api.example' };

// The icons of the four steps, from left to right.
const colours = (page) =>
  page.all((node) => node.attributes?.class?.includes('w-[40px] h-[40px]')).map((node) => node.attributes.class.match(/text-(status-success|text-warning|text-link|text-color-quaternary)/)[1]);

const setChannelOfUser = (currentChannelId) => store.dispatch(actions.setUser(getDefaultUser({ userId: 'me', currentChannelId })));

async function openDiagnosis(t) {
  const tested = [];

  const own = {
    getEnv: () => ADDRESSES,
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
  setChannelOfUser('channel');
  const page = await openDiagnosis(t);
  await tell('sfu-diagnosis-response', { ip: '203.0.113.7', port: 40000 });
  await act(async () => {});
  assert.deepEqual(page.tested, [['api.example'], ['203.0.113.7']]);
  assert.deepEqual(colours(page), Array(4).fill('status-success'));
});

test('without a voice server its test counts as failed', async (t) => {
  setChannelOfUser('channel');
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

test('the reports are empty before the first test, and show no error while it runs', async (t) => {
  let finish;
  const { getEnv } = window.ipcRenderer;
  Object.assign(window.ipcRenderer, { getEnv: () => ADDRESSES, runNetworkDiagnosis: () => new Promise((resolve) => (finish = resolve)) });
  t.after(() => void Object.assign(window.ipcRenderer, { getEnv, runNetworkDiagnosis: undefined }));
  const page = await draw(t, createElement(NetworkDiagnosis, { id: 'networkDiagnosis' }));
  await page.click('diagnosis-reports');
  assert.equal(page.withText('diagnosis-in-progress').length, 0);
  await page.click('start-test');
  await page.click('diagnosis-reports');
  assert.equal(page.withText('diagnosis-in-progress').length, 1);
  assert.doesNotMatch(page.text(), /Error/);
  await act(async () => finish({ diagnosis: [{ domain: 'api.example', dns: { isResolved: false, addresses: [], error: 'no address' }, mtr: { isExecuted: false, hops: [], error: 'no route' } }] }));
  assert.match(page.text(), /MTR Error: no route/);
});

test('the names of the steps follow the language', async (t) => {
  const { default: i18next } = await import('i18next');
  const { initReactI18next } = await import('react-i18next');
  const steps = (name) => ({ translation: { 'diagnosis-initialize': name } });
  const texts = i18next.createInstance();
  await texts.use(initReactI18next).init({ lng: 'one', resources: { one: steps('First'), two: steps('Zuerst') } });
  const page = await draw(t, createElement(NetworkDiagnosis, { id: 'networkDiagnosis' }));
  assert.equal(page.withText('First').length, 1);
  await act(async () => void (await texts.changeLanguage('two')));
  assert.equal(page.withText('Zuerst').length, 1);
});

test('outside of a channel the rest is tested, and the part about the voice says to enter one', async (t) => {
  setChannelOfUser(null);
  const page = await openDiagnosis(t);
  await act(async () => {});
  await page.click('diagnosis-reports');
  assert.deepEqual(page.tested, [['api.example']]);
  assert.match(page.text(), /diagnosis-join-channel-hint/);
  assert.deepEqual(colours(page), ['status-success', 'status-success', 'text-color-quaternary', 'text-color-quaternary']);
  assert.equal(page.withText('start-test').length, 1);
});

test('before the start both pages say what to do', async (t) => {
  const page = await draw(t, createElement(NetworkDiagnosis, { id: 'networkDiagnosis' }));
  assert.equal(page.withText('diagnosis-start-hint').length, 1);
  await page.click('diagnosis-reports');
  assert.equal(page.withText('diagnosis-start-hint').length, 1);
});
