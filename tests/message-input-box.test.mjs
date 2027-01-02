import assert from 'node:assert/strict';
import { test } from 'node:test';
import { act } from 'react';

import { openBox } from './editor-stubs.mjs';

const { MEMBER_TEXT_MAX_LENGTH } = await import('@/shared/limits');
const { clearChannelMessages, setCurrentChannel, setCurrentServer, store } = await import('@/store');
const { Permission } = await import('@/types');
const { getDefaultChannel, getDefaultServer } = await import('@/utils/default');

// Opens the box in a channel. Without a level the user is a member.
async function open(t, { level = Permission.Member, isTextMuted = false, ...channel } = {}) {
  store.dispatch(setCurrentServer(getDefaultServer({ serverId: 'server', properties: { serverPermissionLevel: level } })));
  store.dispatch(setCurrentChannel(getDefaultChannel({ channelId: 'channel', ...channel, properties: { channelPermissionLevel: level, isTextMuted } })));
  return openBox(t, 'message');
}

// Presses the button and Enter, and expects neither to send anything.
async function assertNotSent(box) {
  const count = box.messages().length;
  assert.deepEqual(box.buttons(), ['send (grey)']);
  await box.pressButton('send');
  await box.press('Enter');
  assert.equal(box.messages().length, count);
}

test('the button sends what Enter sends and empties the box', async (t) => {
  const box = await open(t);

  // From the second message on, the text has the size and the colour of the one before.
  for (const send of [() => box.press('Enter'), () => box.press('Enter'), () => box.pressButton('send')]) {
    await box.type('hello');
    assert.deepEqual(box.buttons(), ['send']);
    await send();
  }

  const [, withEnter, withButton] = box.messages();
  assert.match(withEnter, /hello/);
  assert.equal(withButton, withEnter);
  await assertNotSent(box);
});

test('the cursor stays in the box when the button is pressed, grey or not', async (t) => {
  const box = await open(t);
  assert.equal(await box.pressButton('send'), true);
  await box.type('hello');
  assert.equal(await box.pressButton('send'), true);
});

test('blanks alone are not sent', async (t) => {
  const box = await open(t);
  await assertNotSent(box);
  await box.type('   ');
  await assertNotSent(box);
});

test('a message that is too long is not sent', async (t) => {
  const box = await open(t);
  await box.paste('a'.repeat(MEMBER_TEXT_MAX_LENGTH + 1));
  await assertNotSent(box);
  await box.press('Backspace');
  await box.pressButton('send');
  assert.equal(box.messages().length, 1);
});

for (const [who, channel] of Object.entries({
  'somebody whose texts are muted': { isTextMuted: true },
  'a member of a channel without texts': { forbidText: true },
  'a guest of a channel without texts of guests': { level: Permission.Guest, forbidGuestText: true },
})) {
  test(`${who} cannot send`, async (t) => {
    const box = await open(t, channel);
    await box.type('hello');
    await assertNotSent(box);
  });
}

test('a guest can send after the wait, and again after the gap', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 1_000_000 });
  const wait = (ms) => act(async () => t.mock.timers.tick(ms));
  const box = await open(t, { level: Permission.Guest, guestTextMaxLength: 100, guestTextWaitSeconds: 10, guestTextGapSeconds: 3 });
  await box.type('hello');
  await assertNotSent(box);
  await wait(9_999);
  await assertNotSent(box);
  await wait(1);
  assert.deepEqual(box.buttons(), ['send']);
  await box.pressButton('send');
  await box.type('again');
  await wait(2_999);
  await assertNotSent(box);
  await wait(1);
  await box.pressButton('send');
  assert.equal(box.messages().length, 2);
});

test('a guest who presses Enter too early is told why and for how many seconds, once for each wait, and keeps the text', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'] });
  const wait = (ms) => act(async () => t.mock.timers.tick(ms));
  const notices = () => store.getState().channelMessages.data.map(({ type, content, parameter }) => [type, content, parameter]);
  store.dispatch(clearChannelMessages());
  const box = await open(t, { level: Permission.Guest, guestTextMaxLength: 100, guestTextWaitSeconds: 10, guestTextGapSeconds: 3 });
  await box.press('Enter');
  assert.deepEqual(notices(), [], 'nothing to send');
  await box.type('hello');
  await wait(500);
  await box.press('Enter');
  await wait(2_000);
  await box.press('Enter');
  const first = ['warn', 'message:guest-text-wait-left', { 0: '10' }];
  assert.deepEqual(notices(), [first]);
  await wait(7_500);
  await box.press('Enter');
  assert.equal(box.messages().length, 1);
  assert.match(box.messages()[0], /hello/);
  await box.type('again');
  await wait(2_999);
  await box.press('Enter');
  assert.deepEqual(notices(), [first, ['warn', 'message:guest-text-gap-left', { 0: '1' }]]);
  assert.equal(box.messages().length, 1);
});

test('nothing is sent while an input method composes a text', async (t) => {
  const box = await open(t);
  await box.startComposing();
  await box.type('hello');
  await box.pressButton('send');
  await box.press('Enter');
  assert.deepEqual(box.messages(), []);
  await box.endComposing();
  await box.pressButton('send');
  assert.equal(box.messages().length, 1);
});
