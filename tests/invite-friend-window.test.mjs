import assert from 'node:assert/strict';
import { test } from 'node:test';
import { act } from 'react';

import { actions, answer, calls, getDefaultFriendGroup, getDefaultServer, getDefaultUser, openWindow, store, textOf } from './window-stubs.mjs';

const friend = (name, friendGroupId = null, note = '') => ({ ...getDefaultUser({ userId: name, name }), properties: { note, friendGroupId, relationStatus: 2, isBlocked: false } });

store.dispatch(actions.setFriendGroups([getDefaultFriendGroup({ friendGroupId: 'group', name: 'Group', order: 1 })]));

async function openInvitation(t, friends) {
  store.dispatch(actions.setFriends(friends));
  const window = await openWindow(t, 'inviteFriend', { server: getDefaultServer({ serverId: 'server', name: 'Server' }) });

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

test('a search keeps the friends that were chosen before', async (t) => {
  const invitation = await openInvitation(t, [friend('Ann'), friend('Anna'), friend('Bob')]);
  await invitation.choose('Bob');
  await invitation.write('query', 'Ann');
  assert.deepEqual(invitation.listed(), ['Ann', 'Anna']);
  assert.deepEqual(invitation.chosen(), ['Bob']);
  await invitation.choose('Anna');
  assert.deepEqual(invitation.chosen(), ['Anna', 'Bob']);
});

test('a search finds names and notes, in upper and lower case', async (t) => {
  const invitation = await openInvitation(t, [friend('Ann'), friend('Ben', null, 'Brother'), friend('Cid')]);

  for (const [query, found] of Object.entries({ 'ann': ['Ann'], ' ann ': ['Ann'], 'BROTHER': ['Brother (Ben)'], 'ben': ['Brother (Ben)'], 'nobody': [] })) {
    await invitation.write('query', query);
    const [list] = invitation.all((node) => node.attributes['data-list'] === 'friends');
    assert.deepEqual(invitation.all((node) => node.attributes.class?.includes('invite-row'), list).map(textOf), found, query);
  }
});

test('friends are chosen one by one, without check boxes and without a number of them', async (t) => {
  const invitation = await openInvitation(t, [friend('Ann', 'group'), friend('Bob', 'group'), friend('Cid')]);
  await invitation.choose('Ann');
  const boxes = invitation.all((node) => node.nodeName === 'INPUT' && (node.attributes.type ?? node.type) === 'checkbox');
  assert.equal(boxes.length, 0);
  assert.doesNotMatch(invitation.text(), /select-all|invite-total-for/);
});

test('nobody can be invited until a friend is chosen, nor after the last one is no friend any more', async (t) => {
  const invitation = await openInvitation(t, [friend('Ann')]);
  const isGrey = () => 'disabled' in invitation.withText('invite')[0].attributes;
  assert.equal(isGrey(), true);
  await invitation.choose('Ann');
  assert.equal(isGrey(), false);
  await act(async () => void store.dispatch(actions.setFriends([])));
  assert.deepEqual(invitation.chosen(), []);
  assert.equal(isGrey(), true);
});

test('the chosen friends get a link to the server after a confirmation, and the window closes', async (t) => {
  const invitation = await openInvitation(t, [friend('Ann'), friend('Bob'), friend('Cid')]);
  await invitation.choose('Bob');
  await invitation.choose('Ann');
  await invitation.click('invite');
  assert.deepEqual([calls.opened, calls.sent, calls.closed], [['dialogAlert'], [], []]);
  await answer('dialogAlert');
  const address = `https://website.example/join?serverDisplayId=${getDefaultServer().displayId}`;
  const preset = { type: 'dm', content: `<a href='${address}' type='invitation' customLink='true' >${address}</a>`, attachmentIds: [] };

  assert.deepEqual(calls.sent, [
    ['sendDirectMessage', { targetId: 'Bob', preset }],
    ['sendDirectMessage', { targetId: 'Ann', preset }],
  ]);

  assert.deepEqual(calls.closed, ['inviteFriend']);
});
