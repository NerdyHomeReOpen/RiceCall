import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { test } from 'node:test';
import { act, createElement } from 'react';

import { Node, document } from './dom-stubs.mjs';

const STUBS = {
  '@/main/ipc': `
    export const api = { searchServer: async ({ query }) => ({ ok: true, data: globalThis.foundServers?.(query) ?? [] }) };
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

const server = (displayId) => ({ serverId: `server-${displayId}`, displayId, specialId: '', name: displayId, avatarUrl: '' });

async function open(t, answer = () => []) {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const asked = [];
  globalThis.enteredServers.length = 0;

  globalThis.foundServers = (query) => {
    asked.push(query);
    return answer(query);
  };

  const container = document.body.appendChild(new Node(1, 'DIV'));
  const root = createRoot(container);
  await act(async () => root.render(createElement(ServerSearchBar)));

  t.after(async () => {
    delete globalThis.foundServers;
    await act(async () => root.unmount());
    document.body.removeChild(container);
  });

  const input = container.find((node) => node.nodeName === 'INPUT');

  return {
    asked,
    input,
    find: (picture) => container.find((node) => node.attributes.class?.includes(picture)),
    wait: () => act(async () => t.mock.timers.tick(500)),
    enter: (isComposing = false) => act(async () => input.dispatch('keydown', null, { key: 'Enter', isComposing })),
    type: (value) =>
      act(async () => {
        input.type = 'text';
        input.value = value;
        input.dispatch('input');
      }),
  };
}

test('the search box shows the magnifier while it is empty, and a cross that clears it once something is typed', async (t) => {
  const { input, find, type } = await open(t);
  const shown = () => ['icon_search', 'searchCancel'].filter((picture) => find(picture).style.display !== 'none');
  assert.deepEqual(shown(), ['icon_search']);
  await type('rice');
  assert.deepEqual(shown(), ['searchCancel']);
  await act(async () => find('searchCancel').dispatch('click'));
  assert.equal(input.value, '');
  assert.deepEqual(shown(), ['icon_search']);
});

test('only spaces are no search, and stay in the box', async (t) => {
  const { asked, input, type, wait } = await open(t);
  await type('   ');
  await wait();
  assert.deepEqual([asked, input.value], [[], '   ']);
  await type('rice');
  await type('  ');
  await wait();
  assert.deepEqual(asked, ['rice']);
});

test('spaces around an ID, as they come along when it is pasted, do not count', async (t) => {
  const { asked, type, enter } = await open(t, (query) => [server(query)]);
  await type(' 101 ');
  assert.deepEqual(asked, ['101']);
  await enter();
  assert.deepEqual(globalThis.enteredServers, ['server-101']);
});

test('the box takes no more than Main Service searches for', async (t) => {
  const { input } = await open(t);
  assert.equal(input.attributes.maxLength, '100');
});

test('Enter goes to the group whose ID is in the box, not to the one of an earlier search', async (t) => {
  const { type, enter, wait } = await open(t, (query) => [server(query)]);
  await type('10');
  await type('101');
  await enter();
  assert.deepEqual(globalThis.enteredServers, []);
  await wait();
  await enter(true);
  assert.deepEqual(globalThis.enteredServers, [], 'an Enter that picks a word of an input method');
  await enter();
  assert.deepEqual(globalThis.enteredServers, ['server-101']);
});
