// The files beside a text box: added at once, uploaded one after another when the message is sent, and kept when that fails.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { act, createElement } from 'react';

import { calls, draw } from './window-stubs.mjs';

const { useAttachments } = await import('@/hooks/useAttachments');
const { ATTACHMENT_MAX_COUNT, ATTACHMENT_MAX_SIZE_BYTES } = await import('@/shared/limits');
const fileOf = (name, size = 10) => new File([new Uint8Array(size)], name, { type: name.endsWith('.gif') ? 'image/gif' : '' });
const REFUSED = { ok: false, error: { status: 400, message: 'message:invalid-request' } };
const NOT_DELIVERED = { ok: true, data: { isDelivered: false } };
const NO_ANSWER = { ok: false, error: { status: 0, message: 'message:service-unavailable' } };

// The hook with a Main Service that registers every file, and a browser whose uploads the test ends.
async function open(t, { register } = {}) {
  const requests = [];
  const registrations = [];
  const revoked = [];
  let registered = 0;

  const registerAll = async (files) => ({
    ok: true,
    data: files.map(({ fileName }) => {
      registered++;
      return { attachmentId: `${fileName} ${registered}`, uploadUrl: `https://api.example/${fileName}/${registered}` };
    }),
  });

  let hook;

  Object.assign(window.ipcRenderer, {
    createAttachments: async ({ files }) => {
      registrations.push(files);
      return await (register ?? registerAll)(files);
    },
  });

  globalThis.XMLHttpRequest = class {
    upload = {};
    status = 0;

    open(method, url) {
      Object.assign(this, { method, url });
    }

    send(body) {
      requests.push(Object.assign(this, { body }));
    }

    abort() {
      this.isAborted = true;
      this.onloadend();
    }

    answer = (status) => act(async () => void (Object.assign(this, { status }), this.onloadend()));
    report = (loaded, total) => act(async () => this.upload.onprogress({ loaded, total }));
  };

  t.mock.method(URL, 'createObjectURL', (file) => `blob:${file.name}`);
  t.mock.method(URL, 'revokeObjectURL', (url) => void revoked.push(url));
  t.after(() => delete globalThis.XMLHttpRequest);

  const Screen = () => {
    hook = useAttachments();
    return null;
  };

  const page = await draw(t, createElement(Screen));
  const delivered = [];

  // Sends a message, and tells later whether it was sent.
  const send = async (deliver = async () => ({ ok: true, data: null })) => {
    const sending = { isSent: undefined };

    await act(async () => {
      void hook
        .send(async (ids) => {
          delivered.push(ids);
          return await deliver(ids);
        })
        .then((isSent) => (sending.isSent = isSent));
    });

    return sending;
  };

  return {
    ...page,
    requests,
    registrations,
    revoked,
    delivered,
    send,
    hook: () => hook,
    add: (...files) => act(async () => await hook.add(files)),
    remove: (name) => act(async () => hook.remove(hook.items.find(({ fileName }) => fileName === name).id)),
    cancel: () => act(async () => hook.cancel()),
    names: () => hook.items.map(({ fileName }) => fileName),
    states: () => hook.items.map(({ status, progressPercent }) => `${status} ${progressPercent}`),
    dialogs: () => calls.openedWith.map(({ text, message }) => text ?? message),
  };
}

test('what is added is listed, and nothing is uploaded yet', async (t) => {
  const page = await open(t);
  await page.add(fileOf('a.pdf'), fileOf('b.gif'));
  await page.add(fileOf('c.zip'));
  assert.deepEqual(page.names(), ['a.pdf', 'b.gif', 'c.zip']);
  await page.remove('a.pdf');
  assert.deepEqual(page.names(), ['b.gif', 'c.zip']);
  assert.deepEqual([page.registrations, page.requests, page.dialogs()], [[], [], []]);
});

test('what cannot be sent is explained once for each reason, and the rest is added', async (t) => {
  const page = await open(t);
  await page.add(fileOf('a.exe'), fileOf('b.pdf'), fileOf('c.mp4'), fileOf('d.exe'), fileOf('e.zip', ATTACHMENT_MAX_SIZE_BYTES + 1));
  assert.deepEqual(page.names(), ['b.pdf']);
  assert.deepEqual(page.dialogs(), ['attachment-program-unsupported\n\nattachment-video-unsupported\n\nattachment-too-large']);
});

test('a message has at most ten files, also when they are added at the same time', async (t) => {
  const page = await open(t);
  const files = Array.from({ length: ATTACHMENT_MAX_COUNT + 1 }, (_, index) => fileOf(`${index}.pdf`));
  await page.add(...files);

  assert.deepEqual(
    page.names(),
    files.slice(0, -1).map(({ name }) => name),
  );

  assert.deepEqual(page.dialogs(), ['attachment-limit-exceeded']);
  await page.remove('0.pdf');
  await act(async () => await Promise.all([page.hook().add([fileOf('x.pdf')]), page.hook().add([fileOf('y.pdf')])]));
  assert.equal(page.names().length, ATTACHMENT_MAX_COUNT);
});

test('the files go up one after another, and then the message is sent with all of them', async (t) => {
  const page = await open(t);
  await page.add(fileOf('a.pdf', 20), fileOf('b.zip', 30));
  const sending = await page.send();
  assert.equal(page.hook().isSending, true);

  assert.deepEqual(page.registrations, [
    [
      { fileName: 'a.pdf', sizeBytes: 20 },
      { fileName: 'b.zip', sizeBytes: 30 },
    ],
  ]);

  const [first] = page.requests;
  assert.deepEqual([page.requests.length, first.method, first.url, first.body.name], [1, 'PUT', 'https://api.example/a.pdf/1', 'a.pdf']);
  await first.report(5, 20);
  assert.deepEqual(page.states(), ['uploading 25', 'waiting 0']);
  await first.answer(200);
  assert.deepEqual(page.states(), ['uploaded 100', 'uploading 0']);
  assert.deepEqual([page.requests.length, page.delivered], [2, []]);
  await page.requests[1].answer(200);
  assert.deepEqual(page.delivered, [['a.pdf 1', 'b.zip 2']]);
  assert.deepEqual([sending.isSent, page.names(), page.hook().isSending], [true, [], false]);
});

test('while a message is sent, nothing can be added or removed', async (t) => {
  const page = await open(t);
  await page.add(fileOf('a.pdf'));
  await page.send();
  await page.add(fileOf('b.pdf'));
  await page.remove('a.pdf');
  assert.deepEqual(page.names(), ['a.pdf']);
  assert.equal((await page.send()).isSent, false);
  assert.equal(page.requests.length, 1);
});

test('after a break of the network only what is missing goes up again, to the same address', async (t) => {
  const page = await open(t);
  await page.add(fileOf('a.pdf'), fileOf('b.pdf'), fileOf('c.pdf'));
  const broken = await page.send();
  await page.requests[0].answer(200);
  await page.requests[1].answer(0);
  assert.deepEqual([broken.isSent, page.states(), page.dialogs()], [false, ['uploaded 100', 'failed 0', 'waiting 0'], ['attachment-upload-failed']]);
  await page.add(fileOf('d.pdf'));
  const again = await page.send();
  assert.deepEqual(page.registrations[1], [{ fileName: 'd.pdf', sizeBytes: 10 }]);
  for (let index = 2; index < 5; index++) await page.requests[index].answer(200);

  assert.deepEqual(
    page.requests.map(({ url }) => url.slice('https://api.example/'.length)),
    ['a.pdf/1', 'b.pdf/2', 'b.pdf/2', 'c.pdf/3', 'd.pdf/4'],
  );

  assert.deepEqual([again.isSent, page.delivered], [true, [['a.pdf 1', 'b.pdf 2', 'c.pdf 3', 'd.pdf 4']]]);
});

test('an upload that is refused is registered anew', async (t) => {
  const page = await open(t);
  await page.add(fileOf('a.pdf'), fileOf('b.pdf'));
  await page.send();
  await page.requests[0].answer(200);
  await page.requests[1].answer(409);
  const again = await page.send();
  assert.deepEqual(page.registrations[1], [{ fileName: 'b.pdf', sizeBytes: 10 }]);
  await page.requests[2].answer(200);
  assert.deepEqual([again.isSent, page.delivered], [true, [['a.pdf 1', 'b.pdf 3']]]);
});

test('a registration that is refused is explained, and everything stays', async (t) => {
  const page = await open(t, { register: async () => ({ ok: false, error: { status: 429, message: 'message:attachment-quota-exceeded' } }) });
  await page.add(fileOf('a.pdf'));
  const sending = await page.send();
  assert.deepEqual([sending.isSent, page.names(), page.requests.length, page.dialogs()], [false, ['a.pdf'], 0, ['message:attachment-quota-exceeded']]);
});

test('a cancelled message is not sent, and says nothing', async (t) => {
  const page = await open(t);
  await page.add(fileOf('a.pdf'), fileOf('b.pdf'));
  const sending = await page.send();
  await page.requests[0].report(5, 10);
  await page.cancel();
  assert.equal(page.requests[0].isAborted, true);
  assert.deepEqual([sending.isSent, page.delivered, page.requests.length, page.dialogs()], [false, [], 1, []]);
  assert.deepEqual([page.names(), page.states(), page.hook().isSending], [['a.pdf', 'b.pdf'], ['waiting 0', 'waiting 0'], false]);
  await page.send();
  assert.equal(page.requests[1].url, page.requests[0].url);
});

test('a message that is cancelled while the files are registered uploads nothing', async (t) => {
  let answer;
  const page = await open(t, { register: () => new Promise((resolve) => (answer = resolve)) });
  await page.add(fileOf('a.pdf'));
  const sending = await page.send();
  await page.cancel();
  await act(async () => answer({ ok: true, data: [{ attachmentId: 'a', uploadUrl: 'https://api.example/a' }] }));
  assert.deepEqual([sending.isSent, page.requests.length, page.dialogs()], [false, 0, []]);
});

test('a registration that fails after the message was cancelled says nothing', async (t) => {
  let answer;
  const page = await open(t, { register: () => new Promise((resolve) => (answer = resolve)) });
  await page.add(fileOf('a.pdf'));
  const sending = await page.send();
  await page.cancel();
  await act(async () => answer(NO_ANSWER));
  assert.deepEqual([sending.isSent, page.dialogs()], [false, []]);
});

for (const [what, answer] of [
  ['is refused', REFUSED],
  ['is not delivered', NOT_DELIVERED],
]) {
  test(`when the message ${what}, every file is registered and uploaded anew`, async (t) => {
    const page = await open(t);
    await page.add(fileOf('a.pdf'));
    const sending = await page.send(async () => answer);
    await page.requests[0].answer(200);

    // The reason is told elsewhere.
    assert.deepEqual([sending.isSent, page.states(), page.dialogs()], [false, ['waiting 0'], []]);

    await page.send();
    assert.equal(page.registrations.length, 2);
    await page.requests[1].answer(200);
    assert.deepEqual(page.delivered, [['a.pdf 1'], ['a.pdf 2']]);
  });
}

test('without an answer nobody knows whether the message arrived, so the same files are sent again', async (t) => {
  const page = await open(t);
  await page.add(fileOf('a.pdf'));
  const sending = await page.send(async () => NO_ANSWER);
  await page.requests[0].answer(200);
  assert.deepEqual([sending.isSent, page.states(), page.dialogs()], [false, ['uploaded 100'], ['message:service-unavailable']]);
  const again = await page.send();
  assert.deepEqual([again.isSent, page.registrations.length, page.requests.length, page.delivered], [true, 1, 1, [['a.pdf 1'], ['a.pdf 1']]]);
});

test('pictures have a preview, which is given back when it is no longer needed', async (t) => {
  const page = await open(t);
  const gif = (name) => new File([new Uint8Array(3)], name, { type: 'image/gif' });
  await page.add(gif('a.gif'), fileOf('b.pdf'), gif('c.gif'));

  assert.deepEqual(
    page.hook().items.map(({ previewUrl }) => previewUrl),
    ['blob:a.gif', null, 'blob:c.gif'],
  );

  await page.remove('a.gif');
  assert.deepEqual(page.revoked, ['blob:a.gif']);
  await page.send();
  for (const index of [0, 1]) await page.requests[index].answer(200);
  assert.deepEqual(page.revoked, ['blob:a.gif', 'blob:c.gif']);
});
