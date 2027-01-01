// Files and pictures are shown with the message they were sent with, in the channel, in a private chat and in the history.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createElement } from 'react';

import { draw, getDefaultUser, textOf } from './window-stubs.mjs';

const { default: MessageContent } = await import('@/components/features/message-content');
const { default: MessageAttachments } = await import('@/components/features/message-attachments');
const { getFormatFileSize } = await import('@/utils/language');
const MINUTE_MS = 60_000;
const file = (fileName, more) => ({ attachmentId: fileName, fileName, sizeBytes: 2048, width: null, height: null, url: `https://files.example/${fileName}`, ...more });
const picture = (width, height, more) => file(`${width}x${height}.webp`, { width, height, ...more });

const message = (type, content, sentAt, attachments = []) => ({
  type,
  content,
  parameter: {},
  contentMetadata: {},
  sentAt,
  sender: { ...getDefaultUser({ userId: 'ann', name: 'Ann' }), properties: { nickname: null, effectivePermissionLevel: 1 } },
  attachments,
});

for (const type of ['general', 'dm']) {
  test(`${type}: each message keeps its own files, also where the messages of one person are shown together`, async (t) => {
    const messages = [
      message(type, 'first', 0, [file('a.pdf'), file('b.zip')]),
      message(type, '', MINUTE_MS, [file('c.txt')]),
      message(type, 'third', 2 * MINUTE_MS),
      message(type, 'fourth', 3 * MINUTE_MS, [file('d.mp3')]),
    ];

    const page = await draw(t, createElement(MessageContent, { messages }));
    assert.equal(page.withText('Ann').length, 1);
    const text = page.text();
    const order = ['first', 'a.pdf', 'b.zip', 'c.txt', 'third', 'fourth', 'd.mp3'].map((part) => text.indexOf(part));
    assert.ok(!order.includes(-1), text);

    assert.deepEqual(
      order,
      [...order].sort((a, b) => a - b),
    );
  });
}

test('a message without a text leaves no empty line', async (t) => {
  const page = await draw(t, createElement(MessageContent, { messages: [message('general', '', 0, [file('a.pdf')]), message('general', 'text', 1)] }));
  assert.equal(page.all((node) => node.attributes.class?.includes('markdown-content')).length, 1);
});

test('after more than five minutes the name is there again', async (t) => {
  const messages = [0, 5 * MINUTE_MS, 5 * MINUTE_MS + 1].map((sentAt) => message('general', 'text', sentAt));
  const page = await draw(t, createElement(MessageContent, { messages }));
  assert.equal(page.withText('Ann').length, 2);
});

for (const [name, width, height, shown] of [
  ['a wide one', 1200, 600, [300, 150]],
  ['a tall one', 1000, 4000, [75, 300]],
  ['a small one', 40, 20, [40, 20]],
  ['a line', 4000, 2, [300, 1]],
]) {
  test(`a picture has its place before it is loaded, and is at most 300 pixels: ${name}`, async (t) => {
    const attachment = picture(width, height);
    const page = await draw(t, createElement(MessageAttachments, { attachments: [attachment] }));
    const [image] = page.all((node) => node.nodeName === 'IMG');
    assert.deepEqual([Number(image.attributes.width), Number(image.attributes.height), image.attributes.src], [...shown, attachment.url]);
    const link = image.parentNode;
    assert.deepEqual([link.nodeName, link.attributes.href, link.attributes.target], ['A', attachment.url, '_blank']);
  });
}

test('any other file is a card with its name, its size and a link to download it', async (t) => {
  const attachment = file('A very long name of a file.pdf', { sizeBytes: 3.2 * 1024 * 1024 });
  const page = await draw(t, createElement(MessageAttachments, { attachments: [attachment] }));
  const [name] = page.withText(attachment.fileName);
  assert.equal(name.attributes['data-tooltip'], attachment.fileName);
  assert.equal(page.withText('3.2 MB').length, 1);
  const [link] = page.withText('attachment-download');
  assert.deepEqual([link.nodeName, link.attributes.href, link.attributes.target], ['A', attachment.url, '_blank']);
});

test('what is gone is only said to be, be it a picture or a file', async (t) => {
  const page = await draw(t, createElement(MessageAttachments, { attachments: [picture(10, 10, { url: null }), file('a.pdf', { url: null })] }));
  assert.equal(page.withText('attachment-expired').length, 2);
  assert.equal(page.all((node) => ['IMG', 'A'].includes(node.nodeName)).length, 0);
});

test('the size of a file is told in the unit that fits it', () => {
  for (const [sizeBytes, text] of [
    [1, '1 KB'],
    [1024, '1 KB'],
    [1025, '2 KB'],
    [1024 * 1024 - 1, '1 MB'],
    [1024 * 1024, '1 MB'],
    [1.25 * 1024 * 1024, '1.3 MB'],
    [25 * 1024 * 1024, '25 MB'],
  ]) {
    assert.equal(getFormatFileSize(sizeBytes), text, `${sizeBytes}`);
  }
});
