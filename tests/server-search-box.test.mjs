import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { test } from 'node:test';
import { act, createElement } from 'react';

import { Node, document } from './dom-stubs.mjs';

const STUBS = {
  '@/main/ipc': `
    export const api = { searchServer: async ({ query }) => ({ ok: true, data: globalThis.foundServers?.(query) ?? [] }) };
    export const deepLink = { onDeepLink: () => () => {} };
  `,
  'next/image': 'export default () => null;',
  '@/providers/Loading': 'export const useLoading = () => ({ getIsLoading: () => false, loadServer: (serverId) => void globalThis.enteredServers.push(serverId) });',
  '@/hooks/useStore': 'export const useAppSelector = (select) => select({ user: { data: {} }, servers: { data: [] } });',
};

registerHooks({
  resolve: (specifier, context, nextResolve) => (STUBS[specifier] ? { url: `stub:${specifier}`, format: 'module', shortCircuit: true } : nextResolve(specifier, context)),
  load: (url, context, nextLoad) => (url.startsWith('stub:') ? { format: 'module', source: STUBS[url.slice('stub:'.length)], shortCircuit: true } : nextLoad(url, context)),
});

const { createRoot } = await import('react-dom/client');
const { default: ServerSearchBar } = await import('@/components/views/pages/home/ServerSearchBar');

globalThis.enteredServers = [];

test('the search box shows the magnifier while it is empty, and a cross that clears it once something is typed', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const container = document.body.appendChild(new Node(1, 'DIV'));
  const root = createRoot(container);
  await act(async () => root.render(createElement(ServerSearchBar)));

  t.after(async () => {
    await act(async () => root.unmount());
    document.body.removeChild(container);
  });

  const find = (picture) => container.find((node) => node.attributes.class?.includes(picture));
  const input = container.find((node) => node.nodeName === 'INPUT');
  const shown = () => ['icon_search', 'searchCancel'].filter((picture) => find(picture).style.display !== 'none');
  assert.deepEqual(shown(), ['icon_search']);

  await act(async () => {
    input.type = 'text';
    input.value = 'rice';
    input.dispatch('input');
  });

  assert.deepEqual(shown(), ['searchCancel']);
  await act(async () => find('searchCancel').dispatch('click'));
  assert.equal(input.value, '');
  assert.deepEqual(shown(), ['icon_search']);
});

test('Enter goes to the group whose ID is in the box, not to the one of an earlier search', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  globalThis.enteredServers.length = 0;
  const server = (displayId) => ({ serverId: `server-${displayId}`, displayId, specialId: '', name: displayId, avatarUrl: '' });
  globalThis.foundServers = (query) => [server(query)];
  const container = document.body.appendChild(new Node(1, 'DIV'));
  const root = createRoot(container);
  await act(async () => root.render(createElement(ServerSearchBar)));

  t.after(async () => {
    delete globalThis.foundServers;
    await act(async () => root.unmount());
    document.body.removeChild(container);
  });

  const input = container.find((node) => node.nodeName === 'INPUT');
  const enter = (isComposing = false) => act(async () => input.dispatch('keydown', null, { key: 'Enter', isComposing }));

  const type = (value) =>
    act(async () => {
      input.type = 'text';
      input.value = value;
      input.dispatch('input');
    });

  await type('10');
  await type('101');
  await enter();
  assert.deepEqual(globalThis.enteredServers, []);
  await act(async () => t.mock.timers.tick(500));
  await enter(true);
  assert.deepEqual(globalThis.enteredServers, [], 'an Enter that picks a word of an input method');
  await enter();
  assert.deepEqual(globalThis.enteredServers, ['server-101']);
});
