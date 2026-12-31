// The settings of a group and of a channel open without the list of their members, which can take long, and show it when it is there.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { act } from 'react';

import { actions, calls, getDefaultServer, getDefaultUser, openWindow, store, tell } from './window-stubs.mjs';

process.env.MAIN_SERVICE_URL = 'https://api.example';

const { getDefaultChannel } = await import('@/utils/default');
const { Permission } = await import('@/types');
const { Guest, Member, ChannelMod, ServerAdmin, ServerOwner } = Permission;
const SERVER_READS = ['fetchServerMembers', 'fetchMemberApplications'];
const properties = { serverId: 'server', nickname: null, contribution: 0, joinedAt: 1, serverBlockedUntil: 0, channelBlockedUntil: 0, serverPermissionLevel: Member, channelPermissionLevel: Member };
const member = (userId, own = {}) => ({ ...getDefaultUser({ userId, name: `Name of ${userId}` }), properties: { ...properties, ...own } });
const application = (userId, description = 'Hello') => ({ serverId: 'server', sender: getDefaultUser({ userId, name: `Name of ${userId}` }), description, sentAt: 1 });
const server = (level) => getDefaultServer({ serverId: 'server', name: 'Group', lobbyId: 'lobby', properties: { ...getDefaultServer().properties, serverPermissionLevel: level } });
const FAILURE = { ok: false, error: { status: 0, message: 'message:request-timeout' } };

// Every read of a list waits until the test answers it.
async function openSettings(t, type, data, globalPermissionLevel = Guest) {
  store.dispatch(actions.setUser(getDefaultUser({ userId: 'me', globalPermissionLevel })));
  const waiting = {};
  const asked = [];

  for (const name of [...SERVER_READS, 'fetchChannelMembers']) {
    window.ipcRenderer[name] = async (request) => {
      asked.push([name, request]);
      return await new Promise((resolve) => (waiting[name] = resolve));
    };
  }

  const popup = await openWindow(t, type, data);
  const withClass = (name) => popup.all((node) => node.attributes.class?.split(' ').includes(name));

  return {
    ...popup,
    asked,
    tabs: () => withClass('setting-tab').map((node) => node.ownText),
    names: () =>
      popup
        .all((node) => /^Name of \w+$/.test(node.ownText))
        .map((node) => node.ownText)
        .sort(),
    answer: (name, result) => act(async () => waiting[name](Array.isArray(result) ? { ok: true, data: result } : result)),
  };
}

const openGroup = (t, level = ServerOwner, globalLevel = Guest) => openSettings(t, 'serverSetting', { userId: 'me', serverId: 'server', server: server(level), systemSettings: {} }, globalLevel);
const openChannel = (t, level = ServerOwner) => openSettings(t, 'channelSetting', { server: server(level), channel: getDefaultChannel({ channelId: 'channel', serverId: 'server', name: 'Channel' }) });

test('the settings of a group can be changed and saved while the lists are on their way', async (t) => {
  const popup = await openGroup(t);

  assert.deepEqual(popup.asked, [
    ['fetchServerMembers', { serverId: 'server' }],
    ['fetchMemberApplications', { serverId: 'server' }],
  ]);

  assert.deepEqual(popup.tabs(), ['server-info', 'announcement', 'member-management', 'access-permission', 'member-application-management', 'blacklist-management']);
  assert.doesNotMatch(popup.text(), /\(\d+\)/);
  await popup.write('name', 'New name');
  await popup.click('save');
  assert.deepEqual(calls.sent, [['editServer', { serverId: 'server', update: { name: 'New name' } }]]);
});

test('the lists of a group are shown with their numbers once they are there, each on its own', async (t) => {
  const popup = await openGroup(t);
  await popup.answer('fetchMemberApplications', [application('applicant')]);
  assert.deepEqual(popup.tabs().slice(2), ['member-management', 'access-permission', 'member-application-management (1)', 'blacklist-management']);
  await popup.answer('fetchServerMembers', [member('one'), member('two'), member('bad', { serverPermissionLevel: Guest, serverBlockedUntil: -1 })]);
  assert.deepEqual(popup.tabs().slice(4), ['member-application-management (1)', 'blacklist-management (1)']);
  assert.match(popup.text(), /member \(2\)/);
  assert.deepEqual(popup.names(), ['Name of applicant', 'Name of bad', 'Name of one', 'Name of two']);
});

test('the settings of a channel can be used before the list, and show it once it is there', async (t) => {
  const popup = await openChannel(t);
  assert.deepEqual(popup.asked, [['fetchChannelMembers', { serverId: 'server', channelId: 'channel' }]]);
  assert.deepEqual(popup.tabs().slice(-2), ['channel-management', 'blacklist-management']);
  assert.doesNotMatch(popup.text(), /\(\d+\)/);
  await popup.write('channel-name', 'New name');
  await popup.answer('fetchChannelMembers', [member('mod', { channelPermissionLevel: ChannelMod }), member('bad', { channelBlockedUntil: -1 })]);
  assert.deepEqual(popup.tabs().slice(-2), ['channel-management (1)', 'blacklist-management (1)']);
  assert.equal(popup.field('channel-name').value, 'New name');
  await popup.click('save');
  assert.deepEqual(calls.sent, [['editChannel', { serverId: 'server', channelId: 'channel', update: { name: 'New name' } }]]);
});

test('an empty list has the number 0, unlike one that is not there yet', async (t) => {
  const popup = await openGroup(t);
  for (const name of SERVER_READS) await popup.answer(name, []);
  assert.deepEqual(popup.tabs().slice(4), ['member-application-management (0)', 'blacklist-management (0)']);
});

test('a change that arrives while the list of a group is on its way is not taken back by an older list', async (t) => {
  const popup = await openGroup(t);
  await tell('serverMemberUpdate', { userId: 'one', serverId: 'server', update: { properties: { serverBlockedUntil: -1 } } });
  await popup.answer('fetchServerMembers', [member('one'), member('two')]);
  assert.equal(popup.tabs()[5], 'blacklist-management (1)');
  await tell('serverMemberUpdate', { userId: 'two', serverId: 'server', update: { properties: { serverBlockedUntil: -1 } } });
  assert.equal(popup.tabs()[5], 'blacklist-management (2)');
});

test('a change that arrives while the list of a channel is on its way is not taken back by an older list', async (t) => {
  const popup = await openChannel(t);
  await tell('channelMemberUpdate', { userId: 'one', serverId: 'server', channelId: 'channel', update: { properties: { channelPermissionLevel: ChannelMod } } });
  await tell('channelMemberUpdate', { userId: 'two', serverId: 'server', channelId: 'another', update: { properties: { channelPermissionLevel: ChannelMod } } });
  await tell('serverMemberUpdate', { userId: 'two', serverId: 'server', update: { properties: { nickname: 'Nick' } } });
  await popup.answer('fetchChannelMembers', [member('one'), member('two', { channelBlockedUntil: -1 })]);
  assert.deepEqual(popup.tabs().slice(-2), ['channel-management (1)', 'blacklist-management (1)']);
  assert.match(popup.text(), /Nick/);
});

test('applications that come and go while the list is on its way are there once, or not at all', async (t) => {
  const popup = await openGroup(t);
  await tell('serverMemberApplicationAdd', { data: application('new') });
  await tell('serverMemberApplicationAdd', { data: application('late') });
  await tell('serverMemberApplicationRemove', { userId: 'gone', serverId: 'server' });
  await tell('serverMemberApplicationUpdate', { userId: 'old', serverId: 'server', update: { description: 'Changed' } });
  await popup.answer('fetchMemberApplications', [application('old'), application('gone'), application('new')]);
  assert.equal(popup.tabs()[4], 'member-application-management (3)');
  assert.deepEqual(popup.names(), ['Name of late', 'Name of new', 'Name of old']);
});

test('lists that cannot be read stay empty without a number and without a message', async (t) => {
  const popup = await openGroup(t);
  for (const name of SERVER_READS) await popup.answer(name, FAILURE);
  assert.deepEqual(calls.opened, []);
  assert.doesNotMatch(popup.text(), /\(\d+\)/);
  await tell('serverMemberUpdate', { userId: 'one', serverId: 'server', update: { properties: { serverBlockedUntil: -1 } } });
  await popup.write('name', 'New name');
  await popup.click('save');
  assert.equal(calls.sent[0][0], 'editServer');
});

test('the list of a channel that cannot be read stays empty without a message', async (t) => {
  const popup = await openChannel(t);
  await popup.answer('fetchChannelMembers', FAILURE);
  assert.deepEqual(calls.opened, []);
  assert.doesNotMatch(popup.text(), /\(\d+\)/);
});

test('only somebody who can see a list reads it', async (t) => {
  for (const [level, names] of [
    [Guest, []],
    [Member, ['fetchServerMembers']],
    [ChannelMod, ['fetchServerMembers']],
    [ServerAdmin, SERVER_READS],
  ]) {
    assert.deepEqual(
      (await openGroup(t, level)).asked.map(([name]) => name),
      names,
    );
  }

  assert.deepEqual((await openChannel(t, Member)).asked, []);
  assert.equal((await openChannel(t, ChannelMod)).asked.length, 1);
});

test('the lists of members have a minute to arrive, any other read keeps its 15 seconds', async (t) => {
  t.mock.method(console, 'info', () => {});
  const { fetchChannelMembers, fetchMemberApplications, fetchServer, fetchServerMembers } = await import('@/main/api/requests');
  const timeout = t.mock.method(AbortSignal, 'timeout');
  t.mock.method(globalThis, 'fetch', async () => Response.json({ data: [] }));
  await fetchServerMembers({ serverId: 'server' });
  await fetchChannelMembers({ serverId: 'server', channelId: 'channel' });
  await fetchMemberApplications({ serverId: 'server' });
  await fetchServer({ serverId: 'server' });

  assert.deepEqual(
    timeout.mock.calls.map(({ arguments: [ms] }) => ms),
    [60_000, 60_000, 15_000, 15_000],
  );
});

test('the staff of RiceCall sees the applications of a group too, as Main Service lets them', async (t) => {
  const popup = await openGroup(t, Guest, Permission.Staff);
  assert.ok(popup.asked.some(([name]) => name === 'fetchMemberApplications'));
  await popup.answer('fetchMemberApplications', [application('applicant')]);
  assert.ok(popup.tabs().includes('member-application-management (1)'));
});

test('the settings of an own group begin with what the user may do there, and nothing can be changed before the group is read', async (t) => {
  const own = server(ServerOwner);
  let answerGroup;
  store.dispatch(actions.setServers([own]));
  t.after(() => void store.dispatch(actions.setServers([])));
  const popup = await openSettings(t, 'serverSetting', { server: own, answers: { fetchServer: () => new Promise((resolve) => (answerGroup = resolve)) } });
  const save = () => popup.withText('save')[0].attributes.class.split(' ').includes('disabled');
  assert.deepEqual([popup.tabs().length, save(), popup.field('name').value ?? ''], [6, true, '']);
  await popup.click('save');
  assert.deepEqual(calls.sent, []);
  await act(async () => answerGroup({ ok: true, data: own }));
  assert.deepEqual([popup.tabs().length, save(), popup.field('name').value], [6, false, 'Group']);
});
