// Main Service answers GET /channel only for whoever asks, so the channel is read as the operator and the member as the one who is removed.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { actions, calls, draw, getDefaultServer, getDefaultUser, store } from './window-stubs.mjs';

const { buildPopup } = await import('@/components/views/popups/popup-registry');
const { getDefaultChannel } = await import('@/utils/default');
const channel = getDefaultChannel({ channelId: 'channel', serverId: 'server', name: 'Room' });
const IDS = { userId: 'me', targetId: 'other', serverId: 'server', channelId: 'channel' };

for (const [name, channels, asked] of [
  ['a channel that the App does not have', [], { userId: 'me', serverId: 'server', channelId: 'channel' }],
  ['a channel of the group that the user is in', [channel], null],
]) {
  test(`removing somebody from ${name}`, async (t) => {
    const questions = {};

    const read = (key, data) => async (query) => {
      questions[key] = query;
      return { ok: true, data };
    };

    Object.assign(window.ipcRenderer, {
      fetchChannel: read('channel', channel),
      fetchMember: read('member', { ...getDefaultUser({ userId: 'other', name: 'Other' }), properties: { nickname: null } }),
    });

    store.dispatch(actions.setUser(getDefaultUser({ userId: 'me' })));
    store.dispatch(actions.setCurrentServer(getDefaultServer({ serverId: 'server' })));
    store.dispatch(actions.setChannels(channels));
    const page = await draw(t, buildPopup('kickMemberFromChannel', { type: 'kickMemberFromChannel', data: IDS }).node());
    assert.deepEqual([questions.channel ?? null, questions.member], [asked, { userId: 'other', serverId: 'server' }]);
    await page.click('confirm');
    assert.deepEqual([calls.sent[0][0], calls.sent[0][1].userId, calls.sent[0][1].channelId], ['blockUserFromChannel', 'other', 'channel']);
  });
}
