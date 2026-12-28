import assert from 'node:assert/strict';
import { test } from 'node:test';

import { actions, calls, getDefaultFriendGroup, getDefaultServer, getDefaultUser, openWindow, store, tell } from './window-stubs.mjs';

const friend = (name, friendGroupId = null) => ({ ...getDefaultUser({ userId: name, name }), properties: { note: '', friendGroupId, relationStatus: 2, isBlocked: false } });

store.dispatch(actions.setFriendGroups([getDefaultFriendGroup({ friendGroupId: 'group', name: 'Group', order: 1 })]));

async function openInvitation(t, friends) {
  store.dispatch(actions.setFriends(friends));
  const window = await openWindow(t, 'inviteFriend', { server: getDefaultServer({ serverId: 'server', name: 'Server' }) });
  const checkbox = (name) => window.all((node) => node.nodeName === 'INPUT' && (node.attributes.name ?? node.name) === name)[0];

  // The names in one of the two lists.
  const names = (label) => {
    const [list] = window.all((node) => node.attributes['data-list'] === label);
    return friends.map(({ name }) => name).filter((name) => window.all((node) => node.ownText.trim() === name, list).length > 0);
  };

  return {
    ...window,
    listed: () => names('friends'),
    chosen: () => names('chosen'),
    choose: (name, label = 'friends') => window.click(window.all((node) => node.ownText.trim() === name, window.all((node) => node.attributes['data-list'] === label)[0])[0]),
    isAllChecked: () => checkbox('select-all').checked,
    toggleAll: () => window.toggle(checkbox('select-all')),
    toggleGroup: (id) => window.toggle(checkbox(`select-group-${id}`)),
  };
}

test('a click on a friend moves them to the chosen ones, and a click on a chosen one takes them out', async (t) => {
  const invitation = await openInvitation(t, [friend('Ann'), friend('Bob'), friend('Cid')]);
  assert.deepEqual(invitation.chosen(), []);
  await invitation.choose('Ann');
  await invitation.choose('Bob');
  assert.deepEqual(invitation.chosen(), ['Ann', 'Bob']);
  assert.deepEqual(invitation.listed(), ['Ann', 'Bob', 'Cid']);
  await invitation.choose('Ann');
  assert.deepEqual(invitation.chosen(), ['Bob']);
  await invitation.choose('Bob', 'chosen');
  assert.deepEqual(invitation.chosen(), []);
});

test('the box of a group takes the whole group', async (t) => {
  const invitation = await openInvitation(t, [friend('Ann', 'group'), friend('Bob', 'group'), friend('Cid')]);
  await invitation.choose('Cid');
  await invitation.toggleGroup('group');
  assert.deepEqual(invitation.chosen(), ['Ann', 'Bob', 'Cid']);
  await invitation.toggleGroup('group');
  assert.deepEqual(invitation.chosen(), ['Cid']);
});

test('"select all" adds the friends that the search shows, and keeps those chosen before', async (t) => {
  const invitation = await openInvitation(t, [friend('Ann'), friend('Anna'), friend('Bob')]);
  await invitation.choose('Bob');
  await invitation.write('query', 'Ann');
  assert.deepEqual(invitation.listed(), ['Ann', 'Anna']);
  assert.deepEqual(invitation.chosen(), ['Bob']);
  assert.equal(invitation.isAllChecked(), false);
  await invitation.toggleAll();
  assert.deepEqual(invitation.chosen(), ['Ann', 'Anna', 'Bob']);
  assert.equal(invitation.isAllChecked(), true);
  await invitation.toggleAll();
  assert.deepEqual(invitation.chosen(), ['Bob']);
});

test('"select all" is not checked while there is nobody to select', async (t) => {
  const nobody = await openInvitation(t, []);
  assert.equal(nobody.isAllChecked(), false);
});

test('a search that finds nobody does not check "select all" either', async (t) => {
  const invitation = await openInvitation(t, [friend('Ann')]);
  await invitation.choose('Ann');
  await invitation.write('query', 'nobody');
  assert.deepEqual([invitation.listed(), invitation.chosen(), invitation.isAllChecked()], [[], ['Ann'], false]);
});

test('the chosen friends get a link to the server after a confirmation, and the window closes', async (t) => {
  const invitation = await openInvitation(t, [friend('Ann'), friend('Bob'), friend('Cid')]);
  await invitation.choose('Bob');
  await invitation.choose('Ann');
  await invitation.click('invite');
  assert.deepEqual([calls.opened, calls.sent, calls.closed], [['dialogAlert'], [], []]);
  await tell('popup-submit-dialogAlert');
  const address = `https://website.example/join?serverDisplayId=${getDefaultServer().displayId}`;
  const preset = { type: 'dm', content: `<a href='${address}' type='invitation' customLink='true' >${address}</a>` };

  assert.deepEqual(calls.sent, [
    ['sendDirectMessage', { targetId: 'Bob', preset }],
    ['sendDirectMessage', { targetId: 'Ann', preset }],
  ]);

  assert.deepEqual(calls.closed, ['inviteFriend']);
});
