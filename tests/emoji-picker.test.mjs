import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { test } from 'node:test';
import { act, createElement } from 'react';

import { Node, document } from './dom-stubs.mjs';

// next/image needs the real Next.js; a plain picture shows the same here.
registerHooks({
  resolve: (specifier, context, nextResolve) => (specifier === 'next/image' ? { url: 'stub:next/image', format: 'module', shortCircuit: true } : nextResolve(specifier, context)),
  load: (url, context, nextLoad) => {
    if (url !== 'stub:next/image') return nextLoad(url, context);
    const source = `import { createElement } from "${import.meta.resolve('react')}"; export default ({ src, alt, onClick }) => createElement('img', { src, alt, onClick });`;
    return { format: 'module', source, shortCircuit: true };
  },
});

const noop = () => {};
const { createRoot } = await import('react-dom/client');
const { default: ContextMenuProvider } = await import('@/providers/ContextMenu');
const { default: EmojiPicker } = await import('@/components/ui/emoji-picker');

async function openPicker(t) {
  for (const method of ['log', 'info', 'warn', 'error']) t.mock.method(console, method, noop);
  const selected = [];
  const container = document.body.appendChild(new Node(1, 'DIV'));
  const root = createRoot(container);
  const picker = createElement(EmojiPicker, { x: 0, y: 0, direction: 'right-bottom', onEmojiSelect: (code) => void selected.push(code) });
  await act(async () => root.render(createElement(ContextMenuProvider, null, picker)));

  t.after(async () => {
    await act(async () => root.unmount());
    document.body.removeChild(container);
  });

  return { selected, find: (matches) => container.find(matches) };
}

test('a click anywhere in the cell of an emoji takes it', async (t) => {
  const { selected, find } = await openPicker(t);
  const picture = find((node) => node.attributes.alt === 'emoji');
  await act(async () => picture.parentNode.dispatch('click'));
  assert.equal(selected.length, 1);
  await act(async () => picture.dispatch('click'));
  assert.equal(selected.length, 2);
});

test('the tab without emojis cannot be chosen', async (t) => {
  const { find } = await openPicker(t);
  assert.ok('disabled' in find((node) => node.attributes.id === 'btn-vip').attributes);
  assert.ok(!('disabled' in find((node) => node.attributes.id === 'btn-other').attributes));
});
