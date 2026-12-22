import assert from 'node:assert/strict';
import { test } from 'node:test';

import { json, stubFetch } from './api-stubs.mjs';

process.env.MAIN_SERVICE_URL = 'https://api.example';

const { loadPopupData } = await import('@/main/popup/initial-data-loader');
const SYSTEM_SETTINGS = { theme: 'test' };

test('a popup without a loader receives exactly what the caller passed', async () => {
  const data = { message: 'message:hello', parameter: { name: 'Alice' } };
  assert.deepEqual(await loadPopupData('dialogInfo', data, SYSTEM_SETTINGS), data);
});

test('loaded data is merged with the request and the system settings', async () => {
  const request = { userId: 'user-1', serverId: 'server-1' };
  assert.deepEqual(await loadPopupData('createChannel', request, SYSTEM_SETTINGS), { parent: null, ...request, systemSettings: SYSTEM_SETTINGS });
});

test('a popup whose data cannot be read does not load', async (t) => {
  stubFetch(t, [() => json(500, { message: 'message:server-error' })]);
  await assert.rejects(loadPopupData('createChannel', { userId: 'user-1', serverId: 'server-1', channelId: 'channel-1' }, SYSTEM_SETTINGS), { message: 'message:server-error' });
});
