// Removing somebody from a channel only asks whether the user is sure. The person goes to the lobby and can come back at once, so there is no list of them.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { answer, calls, draw, getDefaultServer, openWindow } from './window-stubs.mjs';

const { kickMemberFromChannel } = await import('@/actions');
const { getDefaultChannel } = await import('@/utils/default');
const { Permission } = await import('@/types');
const IDS = { userId: 'other', serverId: 'server', channelId: 'channel' };

test('the question names the person, and only a yes removes them', async (t) => {
  await draw(t, null);
  kickMemberFromChannel('other', 'server', 'channel', 'Ann');
  assert.deepEqual(calls.openedWith, [{ message: 'confirm-kick-user-from-channel', parameter: { 0: 'Ann' } }]);
  assert.deepEqual(calls.sent, []);
  await answer('dialogAlert');
  assert.deepEqual(calls.sent, [['kickUserFromChannel', IDS]]);
});

test('the settings of a channel have no list of blocked people, those of a group have one', async (t) => {
  const server = getDefaultServer({ serverId: 'server', properties: { ...getDefaultServer().properties, serverPermissionLevel: Permission.ServerOwner } });
  const list = async () => ({ ok: true, data: [] });
  Object.assign(window.ipcRenderer, { fetchChannelMembers: list, fetchServerMembers: list, fetchMemberApplications: list });
  const titles = (page) => page.all((node) => node.attributes.class?.split(' ').includes('setting-tab')).map((node) => node.ownText);
  assert.doesNotMatch(titles(await openWindow(t, 'channelSetting', { server, channel: getDefaultChannel({ channelId: 'channel', serverId: 'server' }) })).join(), /blacklist/);
  assert.match(titles(await openWindow(t, 'serverSetting', { server })).join(), /blacklist/);
});
