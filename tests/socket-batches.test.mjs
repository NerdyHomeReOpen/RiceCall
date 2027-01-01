// Main Service refuses an event with too many entries as a whole, so the App sends them in parts.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { answer, calls, draw } from './window-stubs.mjs';

const { editChannels, kickMembersFromServer, moveAllMembersToChannel, rejectAllFriendApplication, rejectAllMemberInvitation } = await import('@/actions');
const { SOCKET_BATCH_MAX_COUNT } = await import('@/shared/limits');
const COUNT = 2 * SOCKET_BATCH_MAX_COUNT + 50;
const ids = Array.from({ length: COUNT }, (_, index) => `id-${index}`);

// What each of them is about, in the order in which it was sent.
const ACTIONS = {
  'moving everybody': { run: () => moveAllMembersToChannel(ids, 'server', 'channel'), event: 'moveUserToChannel', read: ({ userId }) => userId, isAsked: true },
  'kicking everybody': { run: () => kickMembersFromServer(ids, 'server'), event: 'blockUserFromServer', read: ({ userId }) => userId, isAsked: true },
  'the order of the channels': {
    run: () =>
      editChannels(
        'server',
        ids.map((channelId, order) => ({ channelId, order })),
      ),
    event: 'editChannel',
    read: ({ channelId }) => channelId,
  },
  'refusing all friends': { run: () => rejectAllFriendApplication(ids.map((userId) => ({ sender: { userId } }))), event: 'rejectFriendApplication', read: ({ senderId }) => senderId, isAsked: true },
  'refusing all invitations': {
    run: () => rejectAllMemberInvitation(ids.map((serverId) => ({ server: { serverId } }))),
    event: 'rejectMemberInvitation',
    read: ({ serverId }) => serverId,
    isAsked: true,
  },
};

for (const [name, { run, event, read, isAsked = false }] of Object.entries(ACTIONS)) {
  test(`${name} is sent in parts that Main Service takes, in order and complete`, async (t) => {
    await draw(t, null);
    const sent = [];
    const { socketSend } = window.ipcRenderer;

    window.ipcRenderer.socketSend = async (...args) => {
      sent.push(args);
      return { ok: true, data: null };
    };

    t.after(() => (window.ipcRenderer.socketSend = socketSend));
    run();
    if (isAsked) await answer('dialogAlert');

    assert.deepEqual(
      sent.map(([sentEvent, entries]) => [sentEvent, entries.length]),
      [
        [event, SOCKET_BATCH_MAX_COUNT],
        [event, SOCKET_BATCH_MAX_COUNT],
        [event, 50],
      ],
    );

    assert.deepEqual(
      sent.flatMap(([, entries]) => entries.map(read)),
      ids,
    );

    assert.deepEqual(calls.sent, []);
  });
}
