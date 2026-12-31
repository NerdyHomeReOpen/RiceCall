import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { test } from 'node:test';
import { act, createElement } from 'react';

import { Node, document } from './dom-stubs.mjs';

const noop = () => {};

// These need a real browser.
const STUBS = {
  '@tiptap/react': `export * from "${import.meta.resolve('@tiptap/react')}"; export const useEditor = () => null; export const EditorContent = () => null;`,
  '@/components/features/markdown-content': 'export default ({ markdownText }) => markdownText;',
  'next/image': 'export default () => null;',
};

registerHooks({
  resolve: (specifier, context, nextResolve) => (STUBS[specifier] ? { url: `stub:${specifier}`, format: 'module', shortCircuit: true } : nextResolve(specifier, context)),
  load: (url, context, nextLoad) => (url.startsWith('stub:') ? { format: 'module', source: STUBS[url.slice('stub:'.length)], shortCircuit: true } : nextLoad(url, context)),
});

const sent = [];

window.ipcRenderer = new Proxy(
  {
    listen: () => noop,
    getStoreState: () => null,
    socketSend: (event, payload) => void sent.push([event, payload]),
    fetchServerMembers: async () => ({ ok: true, data: members }),
    fetchChannelMembers: async () => ({ ok: true, data: members }),
    fetchMemberApplications: async () => ({ ok: true, data: [] }),
  },
  { get: (calls, name) => calls[name] ?? (() => noop) },
);

window.electronLog = { info: noop, warn: noop, error: noop };

const copied = [];

globalThis.navigator.userAgent = 'Electron';
globalThis.navigator.clipboard = { writeText: async (text) => void copied.push(text) };

const { createRoot } = await import('react-dom/client');
const { Provider } = await import('react-redux');
const { default: ContextMenuProvider } = await import('@/providers/ContextMenu');
const { default: SettingList } = await import('@/components/ui/setting-list');
const { default: ChannelSettingPopup } = await import('@/components/views/popups/channel-setting');
const { default: ServerSettingPopup } = await import('@/components/views/popups/server-setting');
const { setUser, store } = await import('@/store');
const { getDefaultChannel, getDefaultServer, getDefaultUser } = await import('@/utils/default');
const { settle, toOpenData } = await import('./window-records.mjs');
const { Permission } = await import('@/types');
const { Guest, Member, ChannelMod, ServerAdmin, ServerOwner } = Permission;
const textOf = (node) => node.childNodes.map(textOf).join('') || node.nodeValue || node.textContent || '';
const hasClass = (node, name) => node.attributes?.class?.split(' ').includes(name);
const findAll = (root, matches) => [...(matches(root) ? [root] : []), ...root.childNodes.flatMap((node) => findAll(node, matches))];

async function show(t, screen) {
  for (const method of ['log', 'info', 'warn', 'error']) t.mock.method(console, method, noop);
  const container = document.body.appendChild(new Node(1, 'DIV'));
  const root = createRoot(container);
  await act(async () => root.render(createElement(Provider, { store }, createElement(ContextMenuProvider, null, screen))));
  await act(settle);

  t.after(async () => {
    await act(async () => root.unmount());
    document.body.removeChild(container);
  });

  const all = (name) => findAll(container, (node) => hasClass(node, name));
  const footer = () => findAll(all('popup-footer')[0], (node) => hasClass(node, 'button')).map(textOf);

  // React sets the name of an input as a property.
  const field = (name) => container.find((node) => (node.name ?? node.attributes?.name) === name);

  return { container, all, field, footer, tabs: () => all('setting-tab').map(textOf) };
}

const blocked = { serverId: 'server', nickname: null, contribution: 0, joinedAt: 1, serverBlockedUntil: -1, channelBlockedUntil: -1, serverPermissionLevel: Guest, channelPermissionLevel: Guest };
const members = [{ ...getDefaultUser({ userId: 'other', name: 'Other' }), properties: blocked }];

const server = (level) =>
  getDefaultServer({ serverId: 'server', name: 'Group', displayId: '20012607', lobbyId: 'lobby', properties: { ...getDefaultServer().properties, serverPermissionLevel: level } });

const openServer = (t, level) => {
  store.dispatch(setUser(getDefaultUser({ userId: 'me' })));
  return show(t, createElement(ServerSettingPopup, { id: 'serverSetting', ...toOpenData('serverSetting', { server: server(level) }) }));
};

const openChannel = (t, level, channelId = 'channel', options = {}) => {
  store.dispatch(setUser(getDefaultUser({ userId: 'me' })));
  const channel = getDefaultChannel({ channelId, serverId: 'server', name: 'Channel', ...options });
  return show(t, createElement(ChannelSettingPopup, { id: 'channelSetting', ...toOpenData('channelSetting', { server: server(level), channel }) }));
};

test('the settings of a group show the pages that a role may see, and let only admins change something', async (t) => {
  const info = ['server-info', 'announcement'];
  const all = [...info, 'member-management', 'access-permission', 'member-application-management (0)', 'blacklist-management (1)'];

  for (const [level, tabs, footer] of [
    [Guest, info, ['close']],
    [Member, [...info, 'member-management'], ['close']],
    [ChannelMod, [...info, 'member-management'], ['close']],
    [ServerAdmin, all, ['save', 'cancel']],
    [ServerOwner, all, ['save', 'cancel']],
  ]) {
    const popup = await openServer(t, level);
    assert.deepEqual(popup.tabs(), tabs);
    assert.deepEqual(popup.footer(), footer);
    assert.equal('readOnly' in popup.field('name').attributes, level < ServerAdmin);
    assert.equal(!!popup.container.find((node) => node.attributes?.for === 'avatar-upload'), level >= ServerAdmin);
  }
});

test('the settings of a channel show the pages that a role may see, and let only moderators change something', async (t) => {
  const info = ['channel-info', 'channel-announcement'];
  const all = [...info, 'access-permission', 'speaking-permission', 'text-permission', 'channel-management (0)', 'blacklist-management (1)'];

  for (const [level, tabs, footer] of [
    [Guest, info, ['close']],
    [Member, info, ['close']],
    [ChannelMod, all, ['save', 'cancel']],
    [ServerOwner, all, ['save', 'cancel']],
  ]) {
    const popup = await openChannel(t, level);
    assert.deepEqual(popup.tabs(), tabs);
    assert.deepEqual(popup.footer(), footer);
    assert.equal('readOnly' in popup.field('channel-name').attributes, level < ChannelMod);
  }
});

test('the lobby keeps its name, its limit and its access', async (t) => {
  const popup = await openChannel(t, ServerOwner, 'lobby');
  for (const name of ['channel-name', 'user-limit']) assert.ok('disabled' in popup.field(name).attributes, name);
  const access = findAll(popup.container, (node) => node.name === 'visibility');
  assert.equal(access.length, 4);
  for (const { parentNode } of access) assert.ok(hasClass(parentNode, 'disabled'));
});

test('the audio quality of a channel can be changed both ways', async (t) => {
  for (const [from, to] of [
    [64000, 256000],
    [256000, 64000],
  ]) {
    sent.length = 0;
    const popup = await openChannel(t, ServerOwner, 'channel', { bitrate: from });
    const isChosen = (bitrate) => popup.field(`bitrate-${bitrate}`).checked;
    assert.deepEqual([isChosen(from), isChosen(to)], [true, false]);
    await act(async () => popup.field(`bitrate-${to}`).dispatch('click'));
    assert.deepEqual([isChosen(from), isChosen(to)], [false, true]);
    await act(async () => popup.container.find((node) => hasClass(node, 'button') && textOf(node) === 'save').dispatch('click'));
    assert.equal(sent.length, 1);
    assert.equal(sent[0][0], 'editChannel');
    assert.equal(sent[0][1].update.bitrate, to);
  }
});

test('what the blacklist of a group cannot do yet is out of reach of the pointer and the keyboard', async (t) => {
  const popup = await openServer(t, ServerOwner);
  for (const name of ['block-account', 'check-all', 'check-member']) assert.ok('disabled' in popup.field(name).attributes, name);

  for (const label of ['block-ip', 'batch-delete', 'share-server'])
    assert.ok(
      popup.all('disabled').some((node) => textOf(node) === label),
      label,
    );
});

test('the address of a group is copied and says so', async (t) => {
  const popup = await openServer(t, Guest);
  const link = popup.all('link-text').find((node) => textOf(node) === 'copy');
  await act(async () => link.dispatch('click'));
  assert.equal(copied.length, 1);
  assert.match(copied[0], /\/join\?serverDisplayId=20012607$/);
  assert.equal(textOf(link), 'copied');
});

test('a click on the edge of a column, which ends its resizing, does not sort the list', async (t) => {
  const sorted = [];

  const list = await show(
    t,
    createElement(SettingList, {
      title: 'Members',
      fields: [{ translationKey: 'name', key: 'name', minWidth: 100 }],
      query: '',
      sortField: 'name',
      sortDirection: 1,
      children: null,
      onQueryChange: noop,
      onSort: (field) => void sorted.push(field),
    }),
  );

  await act(async () => list.all('resizer')[0].dispatch('click'));
  assert.deepEqual(sorted, []);
  await act(async () => list.container.find((node) => node.nodeName === 'TH' || node.nodeName === 'th').dispatch('click'));
  assert.deepEqual(sorted, ['name']);
});

const press = (popup, name, label) => act(async () => findAll(popup.container, (node) => hasClass(node, name) && textOf(node) === label)[0].dispatch('click'));

const fill = (popup, name, value) =>
  act(async () => {
    popup.field(name).value = value;
    popup.field(name).dispatch('input');
  });

const isGrey = (popup, label) => hasClass(findAll(popup.all('popup-footer')[0], (node) => hasClass(node, 'button') && textOf(node) === label)[0], 'disabled');

test('the announcement of a channel cannot be saved with a video link that is not recognized', async (t) => {
  sent.length = 0;
  const popup = await openChannel(t, ServerOwner);
  await press(popup, 'setting-tab', 'channel-announcement');
  await fill(popup, 'video-link', 'hello');
  assert.equal(isGrey(popup, 'save'), true);
  await press(popup, 'button', 'save');
  assert.equal(sent.length, 0);
  await fill(popup, 'video-link', 'youtu.be/abc');
  assert.equal(isGrey(popup, 'save'), false);
  await press(popup, 'button', 'save');
  assert.equal(sent[0][0], 'editChannel');
  assert.equal(sent[0][1].update.announcement, "<yt data-yt='abc'></yt>");
});

test('the announcement of a group has an editor without fields for a video', async (t) => {
  const popup = await openServer(t, ServerOwner);
  await press(popup, 'setting-tab', 'announcement');
  assert.equal(popup.all('announcement-toolbar').length, 1);
  assert.ok(!popup.field('video-link'));
  assert.equal(isGrey(popup, 'save'), false);
});

for (const [name, open, tab] of [
  ['group', openServer, 'announcement'],
  ['channel', openChannel, 'channel-announcement'],
]) {
  test(`who may not change the announcement of a ${name} sees it without the fields and the button`, async (t) => {
    const popup = await open(t, Guest);
    await press(popup, 'setting-tab', tab);
    assert.ok(!popup.field('video-link'));
    assert.equal(popup.all('announcement-toolbar').length, 0);
    assert.ok(!popup.all('button').some((node) => ['preview', 'edit'].includes(textOf(node))));
  });

  test(`the preview of the announcement of a ${name} can be opened and closed again`, async (t) => {
    const popup = await open(t, ServerOwner);
    await press(popup, 'setting-tab', tab);
    await press(popup, 'button', 'preview');
    assert.equal(popup.all('announcement-toolbar').length, 0);
    await press(popup, 'button', 'edit');
    assert.equal(popup.all('announcement-toolbar').length, 1);
    assert.doesNotMatch(textOf(popup.container), /input-announcement/);
  });
}

test('a slogan from before the limit is shown in full, and another field is saved without it', async (t) => {
  const { SERVER_SLOGAN_MAX_LENGTH } = await import('@/shared/limits');
  const slogan = 'x'.repeat(SERVER_SLOGAN_MAX_LENGTH + 10);
  const server = getDefaultServer({ serverId: 'server', name: 'Server', slogan, properties: { ...getDefaultServer().properties, serverPermissionLevel: ServerOwner } });
  store.dispatch(setUser(getDefaultUser({ userId: 'me' })));
  sent.length = 0;
  const { all, field } = await show(t, createElement(ServerSettingPopup, { id: 'serverSetting', ...toOpenData('serverSetting', { server }) }));
  assert.equal(field('slogan').value, slogan);
  assert.equal(Number(field('slogan').attributes.maxLength), SERVER_SLOGAN_MAX_LENGTH);

  await act(async () => {
    field('name').value = 'New name';
    field('name').dispatch('input');
  });

  await act(async () => findAll(all('popup-footer')[0], (node) => textOf(node) === 'save')[0].dispatch('click'));
  assert.deepEqual(sent, [['editServer', { serverId: 'server', update: { name: 'New name' } }]]);
});
