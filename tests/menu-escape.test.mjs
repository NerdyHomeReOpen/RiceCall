// The escape key closes the menu that is open, and does nothing else then.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { act, createElement } from 'react';

import { Node, document } from './dom-stubs.mjs';
import { openBox } from './editor-stubs.mjs';

const { createRoot } = await import('react-dom/client');
const { default: ContextMenuProvider, useContextMenu } = await import('@/providers/ContextMenu');

let listeners = [];

window.addEventListener = (type, listener, options) => void listeners.push({ type, listener, isCapture: options === true || !!options?.capture });
window.removeEventListener = (type, listener) => void (listeners = listeners.filter((entry) => entry.type !== type || entry.listener !== listener));

// A key goes from the window to the element with the focus and back, until something stops it.
async function press(key, details = {}) {
  let isStopped = false;
  const event = { key, isComposing: false, preventDefault: () => {}, stopPropagation: () => void (isStopped = true), ...details };
  const tell = (isCapture) => listeners.filter((entry) => entry.type === 'keydown' && entry.isCapture === isCapture).forEach(({ listener }) => listener(event));

  await act(async () => {
    tell(true);
    if (!isStopped) document.body.dispatch('keydown', null, { key });
    if (!isStopped) tell(false);
  });
}

const countMenus = () => {
  let count = 0;
  document.body.find((node) => void (node.attributes.class?.includes('context-menu-container') && count++));
  return count;
};

const item = (id, more) => ({ id, label: id, onClick: () => {}, ...more });
const ITEMS = [item('first'), item('parent', { hasSubmenu: true, submenuItems: [item('child')] })];

const MENUS = {
  'a context menu': ({ showContextMenu }) => showContextMenu(0, 0, 'right-bottom', ITEMS),
  'the menu of the microphone': ({ showMicContextMenu }) => showMicContextMenu(0, 0, 'right-bottom', ITEMS),
  'the list of notifications': ({ showNotificationMenu }) => showNotificationMenu(0, 0, 'right-bottom', [{ id: 'first', label: 'first' }]),
  'the emoji': ({ showEmojiPicker }) => showEmojiPicker(0, 0, 'right-bottom'),
  'the colours': ({ showColorPicker }) => showColorPicker(0, 0, 'right-bottom', () => {}),
  'the list of states': ({ showStatusDropdown }) => showStatusDropdown(0, 0, 'right-bottom', () => {}),
};

// A page that listens to the key too, as the chat does.
async function openPage(t) {
  let menus;
  const heard = [];

  const Page = () => {
    menus = useContextMenu();
    return null;
  };

  const onKeyDown = ({ key }) => void heard.push(key);
  window.addEventListener('keydown', onKeyDown);
  const container = document.body.appendChild(new Node(1, 'DIV'));
  const root = createRoot(container);
  await act(async () => root.render(createElement(ContextMenuProvider, null, createElement(Page))));

  t.after(async () => {
    window.removeEventListener('keydown', onKeyDown);
    await act(async () => root.unmount());
    document.body.removeChild(container);
  });

  return { heard, open: (show) => act(async () => show(menus)) };
}

for (const [name, show] of Object.entries(MENUS)) {
  test(`${name} closes, and only the next press reaches the page`, async (t) => {
    const { heard, open } = await openPage(t);
    await open(show);
    assert.equal(countMenus(), 1);
    await press('Escape');
    assert.deepEqual([countMenus(), heard], [0, []]);
    await press('Escape');
    assert.deepEqual(heard, ['Escape']);
  });
}

test('a submenu closes with its menu', async (t) => {
  const { heard, open } = await openPage(t);
  await open(MENUS['a context menu']);
  await act(async () => document.body.find((node) => node.nodeType === 1 && node.ownText === 'parent').dispatch('mouseover'));
  assert.equal(countMenus(), 2);
  await press('Escape');
  assert.deepEqual([countMenus(), heard], [0, []]);
});

test('every other key, and one that ends the input of a word, leaves the menu open and reaches the page', async (t) => {
  const { heard, open } = await openPage(t);
  await open(MENUS['a context menu']);
  await press('a');
  await press('Escape', { isComposing: true });
  assert.deepEqual([countMenus(), heard], [1, ['a', 'Escape']]);
});

test('a private chat goes to its end only when no menu is open', async (t) => {
  const scrolls = [];
  t.mock.method(Node.prototype, 'scrollTo', (position) => void scrolls.push(position));
  await openBox(t, 'directMessage');
  await act(async () => document.body.find((node) => node.attributes.class?.includes('FaceButton.png')).dispatch('click'));
  scrolls.length = 0;
  assert.equal(countMenus(), 1);
  await press('Escape');
  assert.deepEqual([countMenus(), scrolls.length], [0, 0]);
  await press('Escape');
  assert.equal(scrolls.length, 1);
});
