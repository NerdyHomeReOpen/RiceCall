// A message with files, from the box of a channel and from a private chat.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { act } from 'react';

import { openBox } from './editor-stubs.mjs';

const { setCurrentChannel, setCurrentServer, store } = await import('@/store');
const { Permission } = await import('@/types');
const { getDefaultChannel, getDefaultServer } = await import('@/utils/default');
const DONE = { ok: true, data: null };

async function open(t, name, { level = Permission.Member, isTextMuted = false, ...channel } = {}) {
  const sent = [];
  const registrations = [];
  const requests = [];

  Object.assign(window.ipcRenderer, {
    socketSend: async (event, { preset, ...place }) => {
      sent.push({ ...place, content: preset.content, attachmentIds: preset.attachmentIds });
      return DONE;
    },
    createAttachments: async ({ files }) => {
      registrations.push(files);
      return { ok: true, data: files.map(({ fileName }) => ({ attachmentId: fileName, uploadUrl: fileName })) };
    },
  });

  globalThis.XMLHttpRequest = class {
    upload = {};
    status = 0;
    open = () => {};
    send = () => void requests.push(this);
    abort = () => this.onloadend();
    finish = () => act(async () => void (Object.assign(this, { status: 200 }), this.onloadend()));
  };

  const enter = (channelId) => act(async () => void store.dispatch(setCurrentChannel(getDefaultChannel({ channelId, ...channel, properties: { channelPermissionLevel: level, isTextMuted } }))));
  store.dispatch(setCurrentServer(getDefaultServer({ serverId: 'server', properties: { serverPermissionLevel: level } })));
  await enter('channel');
  const box = await openBox(t, name);

  return {
    ...box,
    sent,
    registrations,
    requests,
    enter,
    pasteFile: (fileName, type = '') =>
      act(async () => {
        const file = new File(['content'], fileName, { type });
        let isTaken = false;

        globalThis.editorBox.onPasteCapture({
          clipboardData: { types: ['Files'], items: [{ kind: 'file', getAsFile: () => file, webkitGetAsEntry: () => ({ isDirectory: false }) }] },
          preventDefault: () => void (isTaken = true),
        });

        assert.equal(isTaken, true);
      }),
    isEditable: () => globalThis.editorBox.editor.isEditable,
  };
}

const PLACES = { message: { serverId: 'server', channelId: 'channel' }, directMessage: { targetId: 'other' } };

for (const [name, place] of Object.entries(PLACES)) {
  test(`${name}: a message goes with its files, and the box is empty then`, async (t) => {
    const box = await open(t, name);
    await box.type('hello');
    await box.pasteFile('a.pdf');
    assert.ok(box.text().includes('a.pdf'));
    await box.press('Enter');
    assert.deepEqual([box.registrations.length, box.sent], [1, []]);
    assert.match(box.shown(), /hello/);
    await box.requests[0].finish();

    assert.deepEqual(
      box.sent.map(({ content, ...message }) => message),
      [{ ...place, attachmentIds: ['a.pdf'] }],
    );

    assert.match(box.sent[0].content, /hello/);
    assert.doesNotMatch(box.shown(), /hello/);
    assert.equal(box.text().includes('a.pdf'), false);
  });

  test(`${name}: files can go without a text, also where only blanks were written`, async (t) => {
    for (const text of ['', '   ']) {
      const box = await open(t, name);
      await box.type(text);
      await box.pasteFile('a.pdf');
      await box.pressButton('send');
      await box.requests[0].finish();
      assert.deepEqual(box.sent, [{ ...place, content: '', attachmentIds: ['a.pdf'] }]);
    }
  });

  test(`${name}: during the upload nothing can be changed, and the button cancels`, async (t) => {
    const box = await open(t, name);
    await box.type('hello');
    await box.pasteFile('a.pdf');
    await box.pressButton('send');
    assert.equal(box.isEditable(), false);
    assert.equal(box.buttons().includes('attachment-remove'), false);

    assert.equal(
      box
        .buttons()
        .filter((button) => /^(send|cancel)\b/.test(button))
        .at(-1),
      'cancel',
    );

    await box.press('Enter');
    await box.pressButton('cancel');
    assert.deepEqual([box.sent, box.requests.length, box.isEditable()], [[], 1, true]);
    assert.match(box.shown(), /hello/);
    assert.ok(box.buttons().includes('attachment-remove'));
    assert.ok(box.buttons().includes('send'));
  });

  test(`${name}: a text alone goes at once, without waiting for the answer`, async (t) => {
    const box = await open(t, name);

    window.ipcRenderer.socketSend = (event, { preset }) => {
      box.sent.push(preset.attachmentIds);
      return new Promise(() => {});
    };

    await box.type('hello');
    await box.press('Enter');
    assert.deepEqual([box.sent, box.registrations], [[[]], []]);
    assert.doesNotMatch(box.shown(), /hello/);
  });
}

for (const name of Object.keys(PLACES)) {
  test(`${name}: nothing is sent while a picture is still made smaller`, async (t) => {
    const box = await open(t, name);
    let finish;
    globalThis.createImageBitmap = () => new Promise((_, reject) => (finish = () => reject(new Error('No picture'))));
    t.after(() => delete globalThis.createImageBitmap);
    await box.type('hello');
    await box.pasteFile('a.png', 'image/png');
    await box.press('Enter');
    await box.pressButton('send');
    assert.deepEqual([box.sent, box.registrations], [[], []]);
    await act(async () => finish());
    await box.press('Enter');
    assert.equal(box.registrations.length, 1);
  });
}

test('the message is for the channel where it was sent, although the user goes on to another one', async (t) => {
  const box = await open(t, 'message');
  await box.pasteFile('a.pdf');
  await box.press('Enter');
  await box.enter('next');
  await box.requests[0].finish();
  assert.equal(box.sent[0].channelId, 'channel');
});

for (const [who, channel] of Object.entries({
  'somebody whose texts are muted': { isTextMuted: true },
  'a member of a channel without texts': { forbidText: true },
  'a guest of a channel without texts of guests': { level: Permission.Guest, forbidGuestText: true },
  'a guest who has to wait': { level: Permission.Guest, guestTextMaxLength: 100, guestTextWaitSeconds: 10 },
})) {
  test(`${who} uploads nothing`, async (t) => {
    const box = await open(t, 'message', channel);
    await box.pasteFile('a.pdf');
    await box.press('Enter');
    await box.pressButton('send');
    assert.deepEqual([box.registrations, box.sent], [[], []]);
  });
}
