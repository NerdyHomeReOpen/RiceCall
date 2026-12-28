import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { test } from 'node:test';
import { act, createElement } from 'react';

import { document } from './dom-stubs.mjs';
import { actions, draw, getDefaultServer, openWindow, store, tell } from './window-stubs.mjs';

// The pages are drawn without what stands beside their lines.
const PARTS = [
  'FriendPageHeader',
  'FriendPageSidebar',
  'FriendPageContent',
  'ServerPageSidebar',
  'MicButton',
  'MessageInputBox',
  'MicVolumeSlider',
  'SpeakerVolumeSlider',
  'ShowFrame',
  'VoiceModeButton',
];

const STUBS = {
  'next/dynamic': `import { createElement, lazy, Suspense } from "${import.meta.resolve('react')}"; export default (load) => { const Page = lazy(async () => ({ default: await load() })); return (props) => createElement(Suspense, null, createElement(Page, props)); };`,
  '@/providers/WebRTC': 'const noop = () => {}; const context = new Proxy({}, { get: () => noop }); export const useWebRTC = () => context;',
  ...Object.fromEntries(PARTS.map((name) => [`./${name}`, 'export default () => null;'])),
};

registerHooks({
  resolve: (specifier, context, nextResolve) => (STUBS[specifier] ? { url: `part:${specifier}`, format: 'module', shortCircuit: true } : nextResolve(specifier, context)),
  load: (url, context, nextLoad) => (url.startsWith('part:') ? { format: 'module', source: STUBS[url.slice('part:'.length)], shortCircuit: true } : nextLoad(url, context)),
});

const { default: FriendPage } = await import('@/components/views/pages/friend');
const { default: ServerPage } = await import('@/components/views/pages/server');

store.dispatch(actions.setCurrentServer(getDefaultServer({ serverId: 'group', name: 'Group' })));

const openPage = (Page) => (t) => draw(t, createElement(Page, { isVisible: true }));

const LINES = {
  'the friend page': { open: openPage(FriendPage), side: 'width', size: 270, min: 200, max: 500 },
  'the group page': { open: openPage(ServerPage), side: 'width', size: 270, min: 250, max: 480 },
  'the chat history': { open: (t) => openWindow(t, 'chatHistory'), side: 'width', size: 252, min: 200, max: 400 },
  // The largest size is the room that the messages leave.
  'the announcement beside the messages': { open: openPage(ServerPage), layout: 'three-line', side: 'width', size: 280, min: 200, max: 600 },
  'the announcement above the messages': { open: openPage(ServerPage), layout: 'classic', side: 'height', size: 165, min: 60, max: 300 },
};

const START = 40;
const isShown = (node) => node === document.body || (node.style.display !== 'none' && isShown(node.parentNode));

async function open(t, { open: openLine, layout, side, size, min, max }) {
  const window = await openLine(t);
  for (let i = 0; i < 3; i++) await act(async () => new Promise((resolve) => setImmediate(resolve)));
  if (layout) await tell('channel-ui-mode', layout);
  const className = side === 'width' ? 'resize-handle' : 'resize-handle-vertical';
  const handle = window.all((node) => node.attributes.class?.split(' ').includes(className) && isShown(node)).at(layout ? -1 : 0);
  assert.ok(handle, 'there is a line to drag');
  const siblings = handle.parentNode.childNodes;
  const target = siblings.slice(0, siblings.indexOf(handle)).findLast((node) => node.nodeType === 1 && isShown(node) && !node.attributes.class?.startsWith('resize-handle'));

  // As the browser lays it out.
  const getSize = () => Math.min(max, Math.max(min, Number.parseFloat(target.style[side] ?? size)));

  target.getBoundingClientRect = () => ({ left: START, top: START, [side]: getSize() });
  const dispatch = (type, position) => act(async () => handle.dispatch(type, null, { pointerId: 1, clientX: 0, clientY: 0, [side === 'width' ? 'clientX' : 'clientY']: position }));

  return {
    target,
    getSize,
    press: (position) => dispatch('pointerdown', position),
    move: (position) => dispatch('pointermove', position),
    release: () => {
      handle.capturedPointers.clear();
      return dispatch('pointerup', 0);
    },
  };
}

for (const [name, line] of Object.entries(LINES)) {
  const { size, min, max } = line;

  // The first pixel of the line.
  const first = START + size;

  for (const pixel of [0, 4]) {
    test(`${name}: the line moves as far as the pointer, from pixel ${pixel + 1} of the place to take it`, async (t) => {
      const { getSize, press, move, release } = await open(t, line);
      await move(first + pixel + 10);
      assert.equal(getSize(), size, 'nothing moves before the press');
      await press(first + pixel);
      await move(first + pixel);
      assert.equal(getSize(), size);
      await move(first + pixel + 10);
      assert.equal(getSize(), size + 10);
      await release();
      await move(first + pixel + 30);
      assert.equal(getSize(), size + 10, 'nothing moves after the release');
      await press(first + pixel + 10);
      await move(first + pixel);
      assert.equal(getSize(), size);
    });
  }

  test(`${name}: a line at its limit waits for the pointer to come back`, async (t) => {
    const { getSize, press, move } = await open(t, line);
    const offset = first + 3 - size;
    await press(size + offset);
    await move(min - 50 + offset);
    assert.equal(getSize(), min);
    await move(min - 1 + offset);
    assert.equal(getSize(), min);
    await move(min + 5 + offset);
    assert.equal(getSize(), min + 5);
    await move(max + 50 + offset);
    assert.equal(getSize(), max);
    await move(max + 1 + offset);
    assert.equal(getSize(), max);
    await move(max - 5 + offset);
    assert.equal(getSize(), max - 5);
  });

  test(`${name}: the line stops at whole pixels`, async (t) => {
    const { getSize, press, move } = await open(t, line);
    await press(first + 2.25);
    await move(first + 12.75);
    assert.ok(Number.isInteger(getSize()), `it is at ${getSize()}`);
  });
}

test('the list of the chat history is between 200 and 400 wide', async (t) => {
  const { target } = await open(t, LINES['the chat history']);
  for (const name of ['w-[252px]', 'min-w-[200px]', 'max-w-[400px]']) assert.ok(target.attributes.class.split(' ').includes(name), name);
});
