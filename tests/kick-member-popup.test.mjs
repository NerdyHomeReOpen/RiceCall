import assert from 'node:assert/strict';
import { test } from 'node:test';

process.env.MAIN_SERVICE_URL = 'https://api.example';

const { loadPopupData } = await import('@/main/popup/initial-data-loader');
const SYSTEM_SETTINGS = { theme: 'test' };
const OPERATOR_ID = 'operator-1';
const TARGET_ID = 'target-1';

function stubMainService(t) {
  const requests = [];

  t.mock.method(globalThis, 'fetch', async (url) => {
    const { pathname, searchParams } = new URL(url);
    const query = Object.fromEntries(searchParams);
    requests.push({ path: pathname, query });
    const data = pathname === '/channel' ? { channelId: query.channelId, name: 'Lobby' } : { userId: query.userId, name: 'Target' };
    return new Response(JSON.stringify({ success: true, code: 200, message: 'ok', data }), { status: 200 });
  });

  return requests;
}

test('the kick-from-channel popup reads the channel as the operator and the member as the target', async (t) => {
  const requests = stubMainService(t);
  const request = { userId: OPERATOR_ID, targetId: TARGET_ID, serverId: 'server-1', channelId: 'channel-1' };
  const { data: loaded } = await loadPopupData('kickMemberFromChannel', request, SYSTEM_SETTINGS);
  assert.deepEqual(requests.find((entry) => entry.path === '/channel').query, { userId: OPERATOR_ID, serverId: 'server-1', channelId: 'channel-1' });
  assert.deepEqual(requests.find((entry) => entry.path === '/member').query, { userId: TARGET_ID, serverId: 'server-1' });
  assert.equal(loaded.member.userId, TARGET_ID);
  assert.equal(loaded.channel.name, 'Lobby');
});
