import assert from 'node:assert/strict';
import { test } from 'node:test';

import { json, stubFetch } from './api-stubs.mjs';

process.env.MAIN_SERVICE_URL = 'https://api.example';

const { loadPopupData } = await import('@/main/popup/initial-data-loader');
const SYSTEM_SETTINGS = { theme: 'test' };

test('a popup without a loader receives exactly what the caller passed', async () => {
  const data = { message: 'message:hello', parameter: { name: 'Alice' } };
  assert.deepEqual(await loadPopupData('dialogInfo', data, SYSTEM_SETTINGS), { ok: true, data });
});

test('loaded data is merged with the request and the system settings', async () => {
  const request = { userId: 'user-1', serverId: 'server-1' };
  assert.deepEqual(await loadPopupData('createChannel', request, SYSTEM_SETTINGS), { ok: true, data: { parent: null, ...request, systemSettings: SYSTEM_SETTINGS } });
});

const REQUEST = { userId: 'user-1', serverId: 'server-1', channelId: 'channel-1' };

test('a popup whose data cannot be read gets the failure as Main Service gave it', async (t) => {
  t.mock.method(console, 'error', () => {});
  const failure = { message: 'message:too-many-requests', data: { retryAfterSeconds: 5 } };
  stubFetch(t, [() => json(429, failure)]);
  assert.deepEqual(await loadPopupData('createChannel', REQUEST, SYSTEM_SETTINGS), { ok: false, error: { status: 429, ...failure } });
});

test('an answer that is not what was asked for ends in a failure too', async (t) => {
  t.mock.method(console, 'error', () => {});
  stubFetch(t, [() => json(200, { data: {} })]);
  assert.deepEqual(await loadPopupData('serverSetting', REQUEST, SYSTEM_SETTINGS), { ok: false, error: { status: 502, message: 'message:service-unavailable' } });
});
