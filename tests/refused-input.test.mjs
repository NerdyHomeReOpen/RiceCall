// What Main Service refuses is held back in the window, where the user can still change it.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { act } from 'react';

import { actions, answer, calls, getDefaultServer, getDefaultUser, openWindow, store } from './window-stubs.mjs';

const { getDefaultChannel, getDefaultFriend } = await import('@/utils/default');
const { Permission } = await import('@/types');

store.dispatch(actions.setUser(getDefaultUser({ userId: 'me' })));

const serverProperties = { ...getDefaultServer().properties, serverPermissionLevel: Permission.ServerOwner };
const server = getDefaultServer({ serverId: 'server', name: 'Group', properties: serverProperties });
const friend = { ...getDefaultUser({ userId: 'friend', name: 'Friend' }), properties: { note: '', friendGroupId: null, relationStatus: 2, isBlocked: false } };
const member = { ...getDefaultUser({ userId: 'other', name: 'Other' }), properties: { nickname: 'Old' } };
const isDisabled = (button) => button.attributes.class.split(' ').includes('disabled');

for (const [name, type, data, field, limit] of [
  ['the description of a group', 'serverSetting', { server }, 'description', '200'],
  ['the note for a new friend', 'approveFriend', { senderId: 'friend' }, 'friend-note', '255'],
  ['the note of a friend', 'editFriendNote', { friend }, 'friend-note', '255'],
]) {
  test(`${name} takes no more than ${limit} characters`, async (t) => {
    const window = await openWindow(t, type, data);
    assert.equal(window.field(field).attributes.maxLength, limit);
  });
}

for (const [typed, nickname] of [
  ['   ', null],
  ['', null],
  [' New name ', 'New name'],
]) {
  for (const button of ['confirm', 'apply']) {
    test(`the nickname "${typed}" is sent as ${nickname} with ${button}`, async (t) => {
      const window = await openWindow(t, 'editNickname', { serverId: 'server', member });
      await window.write('nickname', typed);
      await window.click(button);
      assert.deepEqual(calls.sent, [['editMember', { userId: 'other', serverId: 'server', update: { nickname } }]]);
    });
  }
}

// Three bytes for each of these characters.
const announcementOf = (bytes) => '公'.repeat(Math.floor(bytes / 3)) + 'a'.repeat(bytes % 3);

const NAME_FIELDS = { serverSetting: 'name', channelSetting: 'channel-name' };

const SETTINGS = {
  serverSetting: (announcement) => ({ server: { ...server, announcement } }),
  channelSetting: (announcement) => ({ server, channel: getDefaultChannel({ channelId: 'channel', serverId: 'server', name: 'Channel', announcement }) }),
};

for (const [type, getData] of Object.entries(SETTINGS)) {
  test(`${type}: an announcement that is too long keeps the window open with everything in it`, async (t) => {
    const window = await openWindow(t, type, getData(announcementOf(65_536)));
    await window.write(NAME_FIELDS[type], 'New name');
    await window.click('save');
    assert.deepEqual([calls.sent, calls.closed], [[], []]);
    assert.deepEqual([calls.opened, calls.openedWith[0].message], [['dialogError'], 'message:text-too-long']);
    assert.equal(window.field(NAME_FIELDS[type]).value, 'New name');
  });

  test(`${type}: the longest announcement is saved`, async (t) => {
    const window = await openWindow(t, type, getData(announcementOf(65_535)));
    await window.write(NAME_FIELDS[type], 'New name');
    await window.click('save');
    assert.deepEqual([calls.sent.length, calls.opened], [1, []]);
  });
}

const settle = async () => {
  for (let i = 0; i < 5; i++) await new Promise((resolve) => setImmediate(resolve));
};

for (const [outcome, result, avatarUrl] of [
  ['is there', { ok: true, data: { imageName: 'new.webp', imageUrl: '/new.webp' } }, '/new.webp'],
  ['has failed', { ok: false, error: { status: 500, message: 'message:server-error' } }, null],
]) {
  test(`a new group waits until its picture ${outcome}`, async (t) => {
    let finish;
    window.ipcRenderer.uploadImage = () => new Promise((resolve) => (finish = resolve));
    t.after(() => delete window.ipcRenderer.uploadImage);
    const page = await openWindow(t, 'createServer');
    await page.write('server-name', 'Group');
    const confirm = () => page.withText('confirm')[0];
    assert.equal(isDisabled(confirm()), false);

    await act(async () => {
      const field = page.field('avatar');
      Object.assign(field, { files: [new Blob(['picture'])] });
      field.dispatch('change');
      await settle();
    });

    await answer('imageCropper', new Uint8Array(1));
    await page.click(confirm());
    assert.deepEqual([isDisabled(confirm()), calls.sent], [true, []]);

    await act(async () => {
      finish(result);
      await settle();
    });

    assert.equal(isDisabled(confirm()), false);
    await page.click(confirm());
    assert.deepEqual([calls.sent.length, calls.sent[0][1].preset.avatarUrl], [1, avatarUrl]);
  });
}

const HAS_ADD_BUTTON = {
  userInfo: (target) => ({ target, targetServers: { recentServers: [], joinedServers: [], favoriteServers: [] } }),
  directMessage: (target) => ({ target }),
};

const ADD_BUTTONS = {
  userInfo: (window) => window.withText('apply-friend')[0],
  directMessage: (window) => window.all((node) => node.attributes['aria-label'] === 'add-friend' && !('disabled' in node.attributes) && node.disabled !== true)[0],
};

for (const [type, getData] of Object.entries(HAS_ADD_BUTTON)) {
  test(`${type}: somebody whom the user blocks cannot be asked to be a friend`, async (t) => {
    t.after(() => store.dispatch(actions.setFriends([])));
    const target = getDefaultUser({ userId: 'other', name: 'Other' });
    const blocked = (isBlocked) => getDefaultFriend({ ...target, properties: { note: '', friendGroupId: null, relationStatus: 0, isBlocked } });
    store.dispatch(actions.setFriends([blocked(false)]));
    const window = await openWindow(t, type, getData(target));
    assert.ok(ADD_BUTTONS[type](window));
    await act(async () => void store.dispatch(actions.setFriends([blocked(true)])));
    assert.equal(ADD_BUTTONS[type](window), undefined);
  });
}
