import assert from 'node:assert/strict';
import { test } from 'node:test';

import { openApp } from './server-loading-stubs.mjs';

const { store } = await import('@/store');
const ADMIN = 5;
const MEMBER = 2;

const READS = {
  fetchServers: 'servers',
  fetchFriends: 'friends',
  fetchFriendActivities: 'friendActivities',
  fetchFriendGroups: 'friendGroups',
  fetchFriendApplications: 'friendApplications',
  fetchMemberInvitations: 'memberInvitations',
  fetchDirectMessageConversations: 'directMessageConversations',
  fetchServer: 'currentServer',
  fetchMemberApplications: 'memberApplications',
  fetchChannels: 'channels',
  fetchServerOnlineMembers: 'onlineMembers',
  fetchChannel: 'currentChannel',
};

const NAMES = Object.values(READS);
const user = { userId: 'me', name: 'me', status: 'online', globalPermissionLevel: 1, currentServerId: 's1', currentChannelId: 'c1' };
const server = (name, serverPermissionLevel = ADMIN) => ({ serverId: 's1', name, properties: { serverPermissionLevel } });
const channel = (channelId, name) => ({ channelId, serverId: 's1', name, type: 'channel', properties: {} });
const friend = (userId, status) => ({ userId, status, signature: '', properties: { relationStatus: 2 } });
const activity = (activityId, userId, content) => ({ activityId, content, occurredAt: 1000 + activityId, user: { userId } });
const friendGroup = (friendGroupId, name) => ({ friendGroupId, name, order: 0 });
const application = (userId, description) => ({ description, sentAt: 1, sender: { userId } });
const memberApplication = (userId, description) => ({ ...application(userId, description), serverId: 's1' });
const invitation = (serverId, description) => ({ description, sentAt: 1, server: { serverId } });
const conversation = (userId, lastMessageAt) => ({ lastMessageAt, target: { userId } });
const member = (userId, currentChannelId) => ({ userId, currentChannelId, properties: { serverId: 's1' } });

// What Main Service holds before and after the interruption.
const BEFORE = {
  servers: [server('old')],
  friends: [friend('f1', 'online')],
  friendActivities: [activity(1, 'f1', 'old')],
  friendGroups: [friendGroup('g1', 'old')],
  friendApplications: [application('u1', 'old')],
  memberInvitations: [invitation('s2', 'old')],
  directMessageConversations: [conversation('f1', 1)],
  currentServer: server('old'),
  memberApplications: [memberApplication('u2', 'old')],
  channels: [channel('c1', 'lobby'), channel('c2', 'deleted meanwhile')],
  onlineMembers: [member('me', 'c1'), member('left meanwhile', 'c1')],
  currentChannel: channel('c1', 'lobby'),
};

const AFTER = {
  servers: [server('new')],
  friends: [friend('f1', 'offline')],
  friendActivities: [activity(2, 'f1', 'new'), activity(1, 'f1', 'old')],
  friendGroups: [friendGroup('g1', 'new')],
  friendApplications: [application('u1', 'new')],
  memberInvitations: [invitation('s2', 'new')],
  directMessageConversations: [conversation('u1', 2), conversation('f1', 1)],
  currentServer: server('new'),
  memberApplications: [memberApplication('u2', 'new')],
  channels: [channel('c1', 'renamed'), channel('c3', 'created meanwhile')],
  onlineMembers: [member('me', 'c1'), member('joined meanwhile', 'c3')],
  currentChannel: channel('c1', 'renamed'),
};

// Opens the App in channel c1 of server s1. A read answers with what the service held when it was asked, and waits while its name is held.
async function openInChannel(t, ...heldNames) {
  const service = { user, ...BEFORE };
  const holds = new Map();
  const reads = [];

  // Returns what lets go of the reads that started in between.
  const hold = (...names) => {
    const { promise, resolve } = Promise.withResolvers();
    names.forEach((name) => holds.set(name, promise));

    return async () => {
      names.filter((name) => holds.get(name) === promise).forEach((name) => holds.delete(name));
      resolve();
      await app.wait(0);
    };
  };

  const read = (name) => async () => {
    const answer = service[name]?.error ? { ok: false, error: service[name].error } : { ok: true, data: service[name] };
    reads.push(name);
    await holds.get(name);
    return answer;
  };

  const release = hold(...heldNames);
  const app = await openApp(t, { fetchMyUser: read('user'), ...Object.fromEntries(Object.entries(READS).map(([method, name]) => [method, read(name)])) });
  await app.wait(0);

  return {
    ...app,
    service,
    // The names read since the last call, sorted.
    reads: () => reads.splice(0).sort(),
    hold,
    release,
    lose: () => app.receive('disconnect', 'transport close'),
    connect: async () => {
      await app.receive('connect', null);
      await app.receive(...CONNECTED);
      await app.wait(0);
    },
  };
}

// Main Service sends this on every connection, right when it lets the socket into the rooms of the user's server and channel.
const CONNECTED = ['userUpdate', { update: { status: 'online' } }];

const shown = (name) => store.getState()[name].data;
const shownLists = () => Object.fromEntries(NAMES.map((name) => [name, shown(name)]));

test('the first connection reads every list once', async (t) => {
  const app = await openInChannel(t);
  await app.connect();
  assert.deepEqual(app.reads(), [...NAMES, 'user', 'user'].sort());
  assert.deepEqual(shownLists(), BEFORE);
});

test('a reconnect reads every list once more when the signed-in user is read after Main Service let the socket in', async (t) => {
  const app = await openInChannel(t);
  await app.connect();
  await app.lose();
  Object.assign(app.service, AFTER);
  app.reads();
  const release = app.hold('user');
  await app.connect();
  assert.deepEqual(app.reads(), ['user']);
  await release();
  assert.deepEqual(app.reads(), [...NAMES].sort());
  assert.deepEqual(shownLists(), AFTER);
});

// A change between the read and that moment would reach neither the answer nor the socket.
test('a reconnect reads every list once more when the signed-in user is read before Main Service let the socket in', async (t) => {
  const app = await openInChannel(t);
  await app.connect();
  await app.lose();
  app.reads();
  await app.receive('connect', null);
  await app.wait(0);
  assert.deepEqual(app.reads(), ['user']);
  Object.assign(app.service, AFTER);
  await app.receive(...CONNECTED);
  await app.wait(0);
  assert.deepEqual(app.reads(), [...NAMES].sort());
  assert.deepEqual(shownLists(), AFTER);
  await app.receive(...CONNECTED);
  assert.deepEqual(app.reads(), []);
});

test('what arrived on a connection that was lost again does not count for the next one', async (t) => {
  const app = await openInChannel(t);
  await app.lose();
  const release = app.hold('user');
  await app.connect();
  await app.lose();
  await app.receive('connect', null);
  app.reads();
  await release();
  assert.deepEqual(app.reads(), []);
  Object.assign(app.service, AFTER);
  await app.receive(...CONNECTED);
  await app.wait(0);
  assert.deepEqual(app.reads(), [...NAMES].sort());
  assert.deepEqual(shownLists(), AFTER);
});

test('a window that opened after the socket connected reads its lists on the first reconnect too', async (t) => {
  const app = await openInChannel(t);
  await app.lose();
  Object.assign(app.service, AFTER);
  await app.connect();
  assert.deepEqual(shownLists(), AFTER);
});

test('every reconnect counts', async (t) => {
  const app = await openInChannel(t);

  for (const lists of [AFTER, BEFORE, AFTER]) {
    await app.lose();
    Object.assign(app.service, lists);
    await app.connect();
    assert.deepEqual(shownLists(), lists);
  }
});

test('the lists stay on the screen while they are read again, without a loading screen or a dialog', async (t) => {
  const app = await openInChannel(t);
  const states = [];
  t.after(store.subscribe(() => states.push(shownLists())));
  await app.lose();
  app.reads();
  const release = app.hold(...NAMES);
  await app.connect();
  assert.ok(app.reads().includes('channels'));
  assert.equal(app.loading(), null);
  await release();
  states.forEach((state) => assert.deepEqual(state, BEFORE));
  assert.deepEqual(app.dialogs, []);
});

test('lists that cannot be read again stay as they are', async (t) => {
  const app = await openInChannel(t);
  await app.lose();
  NAMES.forEach((name) => (app.service[name] = { error: { status: 500, message: 'message:server-error' } }));
  app.reads();
  await app.connect();
  assert.ok(app.reads().includes('channels'));
  assert.deepEqual(shownLists(), BEFORE);
  assert.deepEqual(app.dialogs, []);
});

// Each event arrives while the read that started before it is still on its way.
const UPDATES = [
  ['a new server', 'servers', ['serverAdd', { data: { ...server('added'), serverId: 's3' } }], [server('old'), { ...server('added'), serverId: 's3' }]],
  ['a renamed server in the list', 'servers', ['serverUpdate', { serverId: 's1', update: { name: 'live' } }], [server('live')]],
  ['the renamed current server', 'currentServer', ['serverUpdate', { serverId: 's1', update: { name: 'live' } }], server('live')],
  ['a renamed server that is not the current one', 'currentServer', ['serverUpdate', { serverId: 's2', update: { name: 'live' } }], server('old')],
  ['a new friend', 'friends', ['friendAdd', { data: friend('f2', 'online') }], [friend('f1', 'online'), friend('f2', 'online')]],
  ["a friend's status", 'friends', ['friendUpdate', { targetId: 'f1', update: { status: 'away' } }], [friend('f1', 'away')]],
  ['a new friend group', 'friendGroups', ['friendGroupAdd', { data: friendGroup('g2', 'live') }], [friendGroup('g1', 'old'), friendGroup('g2', 'live')]],
  ['a renamed friend group', 'friendGroups', ['friendGroupUpdate', { friendGroupId: 'g1', update: { name: 'live' } }], [friendGroup('g1', 'live')]],
  ['a deleted friend group', 'friendGroups', ['friendGroupRemove', { friendGroupId: 'g1' }], []],
  ['a new friend application', 'friendApplications', ['friendApplicationAdd', { data: application('u3', 'live') }], [application('u1', 'old'), application('u3', 'live')]],
  ['a changed friend application', 'friendApplications', ['friendApplicationUpdate', { senderId: 'u1', update: { description: 'live' } }], [application('u1', 'live')]],
  ['an answered friend application', 'friendApplications', ['friendApplicationRemove', { senderId: 'u1' }], []],
  ['a new invitation', 'memberInvitations', ['memberInvitationAdd', { data: invitation('s4', 'live') }], [invitation('s2', 'old'), invitation('s4', 'live')]],
  ['a changed invitation', 'memberInvitations', ['memberInvitationUpdate', { serverId: 's2', update: { description: 'live' } }], [invitation('s2', 'live')]],
  ['an answered invitation', 'memberInvitations', ['memberInvitationRemove', { serverId: 's2' }], []],
  ['a new member application', 'memberApplications', ['serverMemberApplicationAdd', { data: memberApplication('u4', 'live') }], [memberApplication('u2', 'old'), memberApplication('u4', 'live')]],
  ['a changed member application', 'memberApplications', ['serverMemberApplicationUpdate', { userId: 'u2', serverId: 's1', update: { description: 'live' } }], [memberApplication('u2', 'live')]],
  ['an answered member application', 'memberApplications', ['serverMemberApplicationRemove', { userId: 'u2', serverId: 's1' }], []],
  ['a new channel', 'channels', ['channelAdd', { data: channel('c4', 'live') }], [...BEFORE.channels, channel('c4', 'live')]],
  ['a renamed channel', 'channels', ['channelUpdate', { channelId: 'c2', update: { name: 'live' } }], [BEFORE.channels[0], channel('c2', 'live')]],
  ['a deleted channel', 'channels', ['channelRemove', { channelId: 'c2' }], [BEFORE.channels[0]]],
  ['the renamed current channel', 'currentChannel', ['channelUpdate', { channelId: 'c1', update: { name: 'live' } }], channel('c1', 'live')],
  ['a renamed channel that is not the current one', 'currentChannel', ['channelUpdate', { channelId: 'c2', update: { name: 'live' } }], channel('c1', 'lobby')],
  ['a member who came in', 'onlineMembers', ['serverOnlineMemberAdd', { data: member('u5', 'c1') }], [...BEFORE.onlineMembers, member('u5', 'c1')]],
  ['a member who moved', 'onlineMembers', ['serverOnlineMemberUpdate', { userId: 'me', serverId: 's1', update: { currentChannelId: 'c2' } }], [member('me', 'c2'), BEFORE.onlineMembers[1]]],
  ['a member who left', 'onlineMembers', ['serverOnlineMemberRemove', { userId: 'left meanwhile', serverId: 's1' }], [BEFORE.onlineMembers[0]]],
];

for (const [label, name, event, expected] of UPDATES) {
  test(`an update during the first read wins over the older answer: ${label}`, async (t) => {
    const app = await openInChannel(t, name);
    await app.receive(...event);
    await app.release();
    assert.deepEqual(shown(name), expected);
  });

  test(`an update during the read after a reconnect wins over the older answer: ${label}`, async (t) => {
    const app = await openInChannel(t);
    await app.lose();
    app.reads();
    const release = app.hold(name);
    await app.connect();
    assert.ok(app.reads().includes(name));
    await app.receive(...event);
    await release();
    assert.deepEqual(shown(name), expected);
  });
}

test('an update from before the read is not applied to its answer', async (t) => {
  const app = await openInChannel(t);
  await app.receive('channelUpdate', { channelId: 'c1', update: { name: 'live' } });
  await app.lose();
  Object.assign(app.service, AFTER);
  await app.connect();
  assert.deepEqual(shown('channels'), AFTER.channels);
});

for (const [label, activities] of [
  ['lacks it', BEFORE.friendActivities],
  ['has it', AFTER.friendActivities],
]) {
  test(`a friend's new signature during the read is listed once when the answer ${label}`, async (t) => {
    const app = await openInChannel(t);
    await app.lose();
    app.service.friendActivities = activities;
    app.reads();
    const release = app.hold('friendActivities');
    await app.connect();
    assert.ok(app.reads().includes('friendActivities'));
    await app.receive('friendUpdate', { targetId: 'f1', update: { signature: 'new' } });
    await release();

    assert.deepEqual(
      shown('friendActivities').map(({ content }) => content),
      ['new', 'old'],
    );
  });
}

test('a connection lost again while the signed-in user is read still has its lists read after the reconnect', async (t) => {
  const app = await openInChannel(t);
  await app.lose();
  const release = app.hold('user');
  await app.connect();
  await app.lose();
  app.reads();
  await release();
  assert.deepEqual(app.reads(), []);
  Object.assign(app.service, AFTER);
  await app.connect();
  assert.deepEqual(app.reads(), [...NAMES, 'user'].sort());
  assert.deepEqual(shownLists(), AFTER);
});

test('a failed read of the signed-in user leaves the lists to the next reconnect', async (t) => {
  const app = await openInChannel(t);
  await app.lose();
  app.service.user = { error: { status: 500, message: 'message:server-error' } };
  app.reads();
  await app.connect();
  assert.deepEqual(app.reads(), ['user']);
  Object.assign(app.service, AFTER, { user });
  await app.lose();
  await app.connect();
  assert.deepEqual(shownLists(), AFTER);
});

test('an answer from before another interruption does not replace the newer one', async (t) => {
  const app = await openInChannel(t);
  await app.lose();
  const releaseOld = app.hold(...NAMES);
  await app.connect();
  await app.lose();
  Object.assign(app.service, AFTER);
  const releaseNew = app.hold(...NAMES);
  await app.connect();
  await releaseNew();
  await releaseOld();
  assert.deepEqual(shownLists(), AFTER);
});

for (const isUserStale of [false, true]) {
  test(`a user who was removed from the server meanwhile is in no server afterwards${isUserStale ? ', also when the read of the user was too early' : ''}`, async (t) => {
    const app = await openInChannel(t);
    await app.lose();
    const nowhere = { currentServerId: null, currentChannelId: null };
    Object.assign(app.service, AFTER, { user: isUserStale ? user : { ...user, ...nowhere } });
    app.reads();
    await app.receive('connect', null);
    await app.wait(0);
    await app.receive('userUpdate', { update: { status: 'online', ...nowhere } });
    await app.wait(0);
    assert.equal(shown('currentServer').serverId, '');
    assert.equal(shown('currentChannel').channelId, '');
    for (const name of ['channels', 'onlineMembers', 'memberApplications']) assert.deepEqual(shown(name), []);
    assert.deepEqual(app.reads(), ['directMessageConversations', 'friendActivities', 'friendApplications', 'friendGroups', 'friends', 'memberInvitations', 'servers', 'user']);
    assert.deepEqual(app.dialogs, []);
  });
}

test('a user whose channel was deleted meanwhile is in the channel that Main Service moved them to', async (t) => {
  const app = await openInChannel(t);
  await app.receive('userUpdate', { update: { currentChannelId: 'c2' } });
  await app.lose();
  Object.assign(app.service, AFTER, { user: { ...user, currentChannelId: 'c1' } });
  await app.connect();
  assert.equal(shown('currentChannel').channelId, 'c1');
  assert.deepEqual(shown('channels'), AFTER.channels);
});

test('a user who is no longer an admin sees no member applications', async (t) => {
  const app = await openInChannel(t);
  assert.deepEqual(shown('memberApplications'), BEFORE.memberApplications);
  await app.lose();
  app.service.currentServer = server('old', MEMBER);
  await app.connect();
  assert.deepEqual(shown('memberApplications'), []);
});

test('a server that was left before its answer arrives is not shown, and its loading ends', async (t) => {
  const app = await openInChannel(t);
  await app.receive('userUpdate', { update: { currentServerId: null, currentChannelId: null } });
  const release = app.hold('currentServer', 'channels', 'onlineMembers', 'currentChannel');
  await app.enter('s1');
  await app.receive('userUpdate', { update: { currentServerId: 's1', currentChannelId: 'c1' } });
  assert.equal(app.loading(), 'display-s1');
  await app.receive('userUpdate', { update: { currentServerId: null, currentChannelId: null } });
  await release();
  assert.equal(app.loading(), null);
  assert.equal(shown('currentServer').serverId, '');
  assert.equal(shown('currentChannel').channelId, '');
  assert.deepEqual(shown('channels'), []);
  assert.deepEqual(shown('onlineMembers'), []);
});

test('member applications of a server that was left before their answer arrives are not shown', async (t) => {
  const app = await openInChannel(t, 'memberApplications');
  await app.receive('userUpdate', { update: { currentServerId: null, currentChannelId: null } });
  await app.release();
  assert.deepEqual(shown('memberApplications'), []);
});

test('a reconnect while a server is being entered keeps loading until the newer answer arrives', async (t) => {
  const app = await openInChannel(t);
  await app.receive('userUpdate', { update: { currentServerId: null, currentChannelId: null } });
  const releaseOld = app.hold('currentServer');
  await app.enter('s1');
  await app.receive('userUpdate', { update: { currentServerId: 's1', currentChannelId: 'c1' } });
  await app.lose();
  Object.assign(app.service, AFTER);
  const releaseNew = app.hold('currentServer');
  await app.connect();
  await releaseOld();
  assert.equal(app.loading(), 'display-s1');
  await releaseNew();
  assert.equal(app.loading(), null);
  assert.equal(shown('currentServer').name, 'new');
});

test('the page says once that it can hear the socket, not again after a reconnect', async (t) => {
  let count = 0;
  const app = await openApp(t, { startReceivingSocketEvents: () => void count++ });
  assert.equal(count, 1);
  await app.receive('disconnect', 'transport close');
  await app.receive('connect', null);
  await app.receive('userUpdate', { update: { status: 'online' } });
  assert.equal(count, 1);
});

for (const [name, globalPermissionLevel, isRead] of [
  ['the staff of RiceCall reads the applications of every group', 7, true],
  ['a guest reads none', 1, false],
]) {
  test(name, async (t) => {
    const app = await openInChannel(t);
    await app.lose();
    app.service.user = { ...user, globalPermissionLevel };
    app.service.currentServer = server('old', MEMBER);
    app.reads();
    await app.connect();
    assert.equal(app.reads().includes('memberApplications'), isRead);
    assert.deepEqual(shown('memberApplications'), isRead ? BEFORE.memberApplications : []);
  });
}
