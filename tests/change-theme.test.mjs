import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import { act, createElement } from 'react';

import { Node, document } from './dom-stubs.mjs';

const noop = () => {};
const THEMES = ['#111111', '#222222'].map((mainColor) => ({ headerImage: `url(data:${mainColor})`, mainColor, secondaryColor: '#fff' }));

// A slot without a theme holds an empty object.
const SLOTS = [...THEMES, ...Array.from({ length: 5 }, () => ({}))];

const calls = [];

window.ipcRenderer = new Proxy(
  { listen: () => noop, getCustomThemes: () => SLOTS, deleteCustomTheme: (index) => void calls.push(['delete', index]), setCurrentTheme: (theme) => void calls.push(['choose', theme]) },
  { get: (known, name) => known[name] ?? (() => noop) },
);

window.electronLog = { info: noop, warn: noop, error: noop };
globalThis.navigator.userAgent = 'Electron';
window.getComputedStyle = () => ({ getPropertyValue: (name) => name });

const { createRoot } = await import('react-dom/client');
const { default: ContextMenuProvider } = await import('@/providers/ContextMenu');
const { default: ChangeThemePopup } = await import('@/components/views/popups/change-theme');
const findAll = (root, matches) => [...(matches(root) ? [root] : []), ...root.childNodes.flatMap((node) => findAll(node, matches))];

async function show(t) {
  for (const method of ['log', 'info', 'warn', 'error']) t.mock.method(console, method, noop);
  calls.length = 0;
  const container = document.body.appendChild(new Node(1, 'DIV'));
  const root = createRoot(container);
  await act(async () => root.render(createElement(ContextMenuProvider, null, createElement(ChangeThemePopup, { id: 'changeTheme' }))));

  t.after(async () => {
    await act(async () => root.unmount());
    document.body.removeChild(container);
  });

  return (picture) => findAll(container, (node) => node.attributes.class?.includes(picture));
}

test('every custom theme, and no empty slot, has a button that deletes it and does not choose it', async (t) => {
  const find = await show(t);
  const buttons = find('icon_del_skin.png');
  assert.equal(buttons.length, THEMES.length);
  await act(async () => buttons[1].dispatch('click'));
  assert.deepEqual(calls, [['delete', 1]]);
});

test('a click on a custom theme itself still chooses it', async (t) => {
  const find = await show(t);
  await act(async () => find('icon_del_skin.png')[0].parentNode.dispatch('click'));
  assert.deepEqual(calls, [['choose', { headerImage: '--header-image', mainColor: '--main-color', secondaryColor: '--secondary-color' }]]);
});

test('every built-in theme but the default one has its own picture for the title bar', () => {
  const popup = readFileSync(new URL('../src/components/views/popups/change-theme/index.tsx', import.meta.url), 'utf8');
  const themes = [...popup.matchAll(/^ {2}["'](bg-black .*)["'],$/gm)].map(([, theme]) => theme);
  assert.equal(themes.length, 19);
  const plain = themes.filter((theme) => !theme.includes("[--header-image:url('/skin/"));
  assert.equal(plain.length, 1);
  assert.match(plain[0], /\[--main-color:#0073c6\]/);
  for (const [, picture] of popup.matchAll(/url\('(\/skin\/[^']+)'\)/g)) assert.ok(existsSync(fileURLToPath(new URL(`../public${picture}`, import.meta.url))), picture);
});
