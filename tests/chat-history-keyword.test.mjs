// The keyword of the message history is used when the user presses Enter, not when an input method takes the key.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { act } from 'react';

import { openWindow } from './window-stubs.mjs';

test('the Enter that picks a word of an input method does not search', async (t) => {
  const asked = [];

  window.ipcRenderer.fetchDirectMessages = async ({ keyword }) => {
    asked.push(keyword);
    return { ok: true, data: { messages: [], total: 0, page: 1, pageSize: 10 } };
  };

  t.after(() => delete window.ipcRenderer.fetchDirectMessages);
  const page = await openWindow(t, 'chatHistory', { targetId: 'other' });
  const [input] = page.all((node) => node.attributes.id === 'chat-history-keyword');
  const enter = (isComposing) => act(async () => input.dispatch('keydown', null, { key: 'Enter', isComposing }));

  await act(async () => {
    input.type = 'text';
    input.value = 'rice';
    input.dispatch('input');
  });

  asked.length = 0;
  await enter(true);
  assert.deepEqual(asked, []);
  await enter(false);
  assert.deepEqual(asked, ['rice']);
});
