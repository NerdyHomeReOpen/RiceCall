import assert from 'node:assert/strict';
import { test } from 'node:test';
import { act } from 'react';

import { openBox, setAnswers, setTarget } from './editor-stubs.mjs';

const { MEMBER_TEXT_MAX_LENGTH } = await import('@/shared/limits');
const { setFriends, store, updateFriends } = await import('@/store');
const { RelationStatus } = await import('@/types');
const { getDefaultUser } = await import('@/utils/default');
const friend = (relationStatus, isBlocked) => ({ ...getDefaultUser({ userId: 'other', status: 'online' }), properties: { relationStatus, isBlocked, note: '', friendGroupId: null } });

async function open(t, { friends = [], ...target } = {}) {
  store.dispatch(setFriends(friends));
  setTarget({ status: 'online', ...target });
  t.after(() => setTarget({}));
  return openBox(t, 'directMessage');
}

const WINDOW_BUTTONS = ['minimize', 'maximize', 'close'];
const personButtons = (box) => box.buttons().slice(0, box.buttons().indexOf(WINDOW_BUTTONS[0]));

test('the buttons for a friend', async (t) => {
  const box = await open(t, { friends: [friend(RelationStatus.Friend, false)] });
  assert.deepEqual(personButtons(box), ['send-file', 'block', 'temporary-chat (grey)', 'report']);
});

test('the button for files asks for any file, and what is chosen is listed', async (t) => {
  const box = await open(t, { friends: [friend(RelationStatus.Friend, false)] });
  const input = box.field('attachments');
  let asked = null;
  input.click = () => void (asked = input.accept);
  await box.pressButton('send-file');
  assert.equal(asked, '');
  input.files = ['a.pdf', 'b.zip'].map((name) => new File(['content'], name));
  input.value = 'a.pdf';
  await act(async () => input.dispatch('change'));
  assert.match(box.text(), /a\.pdf.*b\.zip/);

  // The browser would say nothing about the same file otherwise.
  assert.equal(input.value, '');
});

test('somebody who is no friend can be blocked', async (t) => {
  const box = await open(t);
  assert.deepEqual(personButtons(box), ['add-friend', 'block', 'report']);
});

test('after a friend is blocked, which ends the friendship, the block can be taken back', async (t) => {
  const box = await open(t, { friends: [friend(RelationStatus.Friend, false)] });
  await act(async () => store.dispatch(updateFriends([{ targetId: 'other', update: { properties: { relationStatus: RelationStatus.Stranger, isBlocked: true } } }])));
  assert.deepEqual(personButtons(box), ['add-friend (grey)', 'unblock', 'report']);
});

test('the window has its own buttons to minimize, maximize and close it', async (t) => {
  const box = await open(t);
  const first = box.buttons().indexOf(WINDOW_BUTTONS[0]);
  assert.deepEqual(box.buttons().slice(first, first + 3), WINDOW_BUTTONS);
});

const sendButton = (box) => box.buttons().find((title) => ['send', 'send (grey)'].includes(title));

test('the button sends what Enter sends and empties the box', async (t) => {
  const box = await open(t);

  // From the second message on, the text has the size and the colour of the one before.
  for (const send of [() => box.press('Enter'), () => box.press('Enter'), () => box.pressButton('send')]) {
    await box.type('hello');
    await send();
  }

  const [, withEnter, withButton] = box.messages();
  assert.match(withEnter, /hello/);
  assert.equal(withButton, withEnter);
  assert.equal(sendButton(box), 'send (grey)');
});

test('the cursor stays in the box when the button is pressed, grey or not', async (t) => {
  const box = await open(t);
  assert.equal(await box.pressButton('send'), true);
  await box.type('hello');
  assert.equal(await box.pressButton('send'), true);
});

test('nothing is sent while an input method composes a text', async (t) => {
  const box = await open(t);
  await box.startComposing();
  await box.type('hello');
  await box.pressButton('send');
  assert.deepEqual(box.messages(), []);
});

test('the button is grey while there is nothing to send', async (t) => {
  const box = await open(t);
  assert.equal(sendButton(box), 'send (grey)');
  await box.type('   ');
  assert.equal(sendButton(box), 'send (grey)');
  await box.type('a');
  assert.equal(sendButton(box), 'send');
});

test('a message can be as long as in a channel, where new lines and emojis do not count', async (t) => {
  const box = await open(t);
  await box.commands((editor) => editor.commands.insertEmoji({ code: 'smile' }));
  await box.paste(`\n${'a'.repeat(MEMBER_TEXT_MAX_LENGTH)}`);
  assert.equal(sendButton(box), 'send');
  await box.type('a');
  assert.equal(sendButton(box), 'send (grey)');
  await box.press('Enter');
  assert.deepEqual(box.messages(), []);
  await box.press('Backspace');
  await box.press('Enter');
  assert.equal(box.messages().length, 1);
});

test('an emoji alone can be sent', async (t) => {
  const box = await open(t);
  await box.commands((editor) => editor.commands.insertEmoji({ code: 'smile' }));
  assert.equal(sendButton(box), 'send');
});

test('the note about somebody who is no friend can be closed', async (t) => {
  const box = await open(t);
  assert.match(box.text(), /non-friend-message/);
  await box.pressButton('close');
  assert.doesNotMatch(box.text(), /non-friend-message/);
});

for (const [name, fetchUser] of [
  ['before the data of the other person is there', () => new Promise(() => {})],
  ['when the other person cannot be read', async () => ({ ok: false, error: { status: 500, message: 'message:internal-server-error' } })],
]) {
  test(`${name}, a message is sent once and the box is empty`, async (t) => {
    setAnswers({ fetchUser });
    t.after(() => setAnswers({}));
    const box = await open(t);
    await box.type('hello');
    assert.match(await box.saved(), /hello/);
    assert.equal(box.messages().length, 1);
    assert.doesNotMatch(box.shown(), /hello/);
  });
}
