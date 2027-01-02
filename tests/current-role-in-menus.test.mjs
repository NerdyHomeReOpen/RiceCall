import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { test } from 'node:test';
import i18next from 'i18next';
import { act, createElement } from 'react';

import { Node, document } from './dom-stubs.mjs';

const noop = () => {};

// These need a real browser.
const STUBS = {
  '@tiptap/react': `export * from "${import.meta.resolve('@tiptap/react')}"; export const useEditor = () => null; export const EditorContent = () => null;`,
  '@/components/features/markdown-content': 'export default ({ markdownText }) => markdownText;',
};

registerHooks({
  resolve: (specifier, context, nextResolve) => (STUBS[specifier] ? { url: `stub:${specifier}`, format: 'module', shortCircuit: true } : nextResolve(specifier, context)),
  load: (url, context, nextLoad) => (url.startsWith('stub:') ? { format: 'module', source: STUBS[url.slice('stub:'.length)], shortCircuit: true } : nextLoad(url, context)),
});

const listeners = new Map();

let sent = [];

window.ipcRenderer = new Proxy(
  {
    listen: (channel, listener) => {
      listeners.set(channel, (listeners.get(channel) ?? new Set()).add(listener));
      return () => listeners.get(channel).delete(listener);
    },
    socketSend: (event, payload) => void sent.push([event, payload]),
    getStoreState: () => null,
  },
  { get: (calls, name) => calls[name] ?? (() => noop) },
);

window.electronLog = { info: noop, warn: noop, error: noop };
globalThis.navigator.userAgent = 'Electron';

const { createRoot } = await import('react-dom/client');
const { Provider } = await import('react-redux');
const { default: ContextMenuProvider } = await import('@/providers/ContextMenu');
const { default: ChannelMessage } = await import('@/components/features/message-content/ChannelMessage');
const { default: ChannelSettingPopup } = await import('@/components/views/popups/channel-setting');
const { removeOnlineMembers, setCurrentChannel, setCurrentServer, setOnlineMembers, setUser, store, updateOnlineMembers } = await import('@/store');
const { getDefaultChannel, getDefaultServer, getDefaultUser } = await import('@/utils/default');
const { settle, toOpenData } = await import('./window-records.mjs');
const { Permission } = await import('@/types');
const { Guest, Member, ChannelMod, ChannelAdmin, ServerAdmin, ServerOwner } = Permission;
const MANAGEMENT = 'member-management';

// Every text is its own key.
await i18next.init({ lng: 'cimode' });

const textOf = (node) => node.childNodes.map(textOf).join('') || node.nodeValue || node.textContent || '';
const hasClass = (node, name) => node.attributes?.class?.split(' ').includes(name);
const findAll = (root, matches) => [...(matches(root) ? [root] : []), ...root.childNodes.flatMap((node) => findAll(node, matches))];

async function show(t, screen) {
  for (const method of ['log', 'info', 'warn', 'error']) t.mock.method(console, method, noop);
  sent = [];
  const container = document.body.appendChild(new Node(1, 'DIV'));
  const root = createRoot(container);
  await act(async () => root.render(createElement(Provider, { store }, createElement(ContextMenuProvider, null, screen))));
  await act(settle);

  t.after(async () => {
    await act(async () => root.unmount());
    document.body.removeChild(container);
  });

  const menus = () => findAll(container, (node) => hasClass(node, 'context-menu-container'));
  const itemsOf = (menu) => menu?.childNodes.filter((node) => hasClass(node, 'relative')) ?? [];
  let hovered = null;

  // Right-clicks target, which takes the pointer out of a menu that is still open, and points at the member management.
  const openMenu = async (target) => {
    await act(async () => hovered?.dispatch('mouseout', target));
    await act(async () => target.dispatch('contextmenu'));
    const items = itemsOf(menus()[0]);
    const labels = items.map(textOf);
    const management = items[labels.indexOf(MANAGEMENT)];
    if (management) await act(async () => management.dispatch('mouseover'));
    hovered = management;
    return { labels, management: itemsOf(menus()[1]).map(textOf) };
  };

  const click = (label) =>
    act(async () =>
      itemsOf(menus()[1])
        .find((node) => textOf(node) === label)
        .dispatch('click'),
    );

  return { container, openMenu, click };
}

const server = (level) => getDefaultServer({ serverId: 'server', lobbyId: 'lobby', properties: { ...getDefaultServer().properties, serverPermissionLevel: level } });
const channel = getDefaultChannel({ channelId: 'channel', categoryId: 'category', serverId: 'server' });
const other = getDefaultUser({ userId: 'other', name: 'Other' });

// A message that the other user sent with one role; they are online with another one, or have left when that is null.
async function openMessage(t, { viewer, sentAs, now }) {
  store.dispatch(setUser(getDefaultUser({ userId: 'me' })));
  store.dispatch(setCurrentServer(server(viewer)));
  store.dispatch(setCurrentChannel(channel));
  const properties = { serverId: 'server', nickname: null, effectivePermissionLevel: now };
  store.dispatch(setOnlineMembers(now === null ? [] : [{ ...other, currentChannelId: 'channel', properties }]));
  const sender = { ...other, properties: { nickname: null, effectivePermissionLevel: sentAs } };
  const screen = await show(t, createElement(ChannelMessage, { messageGroup: { type: 'general', sender, messages: [{ content: 'hi', attachments: [] }], sentAt: 1 } }));
  const header = () => screen.container.find((node) => node.childNodes.some((child) => child.nodeType === 1 && child.ownText === other.name));

  return {
    ...screen,
    open: () => screen.openMenu(header()),
    icon: () => header().childNodes.find((node) => node.attributes.class.includes('permission-lv-'))?.attributes.class,
    change: (effectivePermissionLevel) => act(async () => store.dispatch(updateOnlineMembers([{ userId: 'other', serverId: 'server', update: { properties: { effectivePermissionLevel } } }]))),
    leave: () => act(async () => store.dispatch(removeOnlineMembers([{ userId: 'other', serverId: 'server' }]))),
  };
}

const roleItems = ({ management }) => management.filter((label) => label !== 'terminate-member');

test('the menu of an old message can remove a server admin who was appointed after it, and appoint them again', async (t) => {
  const message = await openMessage(t, { viewer: ServerOwner, sentAs: Member, now: Member });
  assert.deepEqual(roleItems(await message.open()), ['set-channel-mod', 'set-channel-admin', 'set-server-admin']);
  await message.change(ServerAdmin);
  assert.deepEqual(roleItems(await message.open()), ['unset-server-admin']);
  await message.click('unset-server-admin');
  assert.deepEqual(sent, [['editServerPermission', { userId: 'other', serverId: 'server', update: { permissionLevel: Member } }]]);
  await message.change(Member);
  assert.deepEqual(roleItems(await message.open()), ['set-channel-mod', 'set-channel-admin', 'set-server-admin']);
  await message.click('set-server-admin');
  assert.deepEqual(sent[1], ['editServerPermission', { userId: 'other', serverId: 'server', update: { permissionLevel: ServerAdmin } }]);
});

test('the menu of a message goes by the role in the message once its sender has left the server', async (t) => {
  const message = await openMessage(t, { viewer: ServerOwner, sentAs: ServerAdmin, now: Member });
  assert.deepEqual(roleItems(await message.open()), ['set-channel-mod', 'set-channel-admin', 'set-server-admin']);
  await message.leave();
  const menu = await message.open();
  assert.deepEqual(roleItems(menu), ['unset-server-admin']);
  assert.deepEqual(menu.labels, ['direct-message', 'view-profile', 'block', MANAGEMENT]);
});

const MANAGING = ['kick-channel', 'kick-server', 'block', MANAGEMENT];
const managingItems = ({ labels }) => labels.filter((label) => MANAGING.includes(label));

test('the menu of a message has nothing to manage for someone who has the same role by now', async (t) => {
  const message = await openMessage(t, { viewer: ServerAdmin, sentAs: Member, now: ServerAdmin });
  assert.deepEqual(managingItems(await message.open()), []);
  await message.change(Member);
  assert.deepEqual(managingItems(await message.open()), MANAGING);
});

test('the menu of a message invites a guest, and not someone who is a member by now', async (t) => {
  const message = await openMessage(t, { viewer: ServerAdmin, sentAs: Guest, now: Guest });
  assert.ok((await message.open()).labels.includes('invite-to-be-member'));
  await message.change(Member);
  assert.ok(!(await message.open()).labels.includes('invite-to-be-member'));
});

test('the icon next to a message keeps the role that its sender had', async (t) => {
  const message = await openMessage(t, { viewer: ServerOwner, sentAs: ChannelMod, now: ServerAdmin });
  assert.match(message.icon(), /permission-lv-3$/);
});

// The setting of a channel that lists the other user with one role in the server and one in the channel.
async function openSetting(t, { viewer, inServer, inChannel }) {
  store.dispatch(setUser(getDefaultUser({ userId: 'me' })));

  const properties = {
    serverId: 'server',
    nickname: null,
    contribution: 0,
    joinedAt: 1,
    serverBlockedUntil: 0,
    serverPermissionLevel: inServer,
    channelPermissionLevel: inChannel,
  };

  window.ipcRenderer.fetchChannelMembers = async () => ({ ok: true, data: [{ ...other, properties }] });
  store.dispatch(setCurrentServer(server(viewer)));
  const screen = await show(t, createElement(ChannelSettingPopup, { id: 'channelSetting', ...toOpenData('channelSetting', { server: server(viewer), channel }) }));
  const row = () => screen.container.find((node) => node.nodeName === 'TR' && textOf(node).includes('Other'));

  return {
    ...screen,
    row,
    open: () => screen.openMenu(row()),
    receive: (event, item) => act(async () => listeners.get(event)?.forEach((listener) => listener({ userId: 'other', serverId: 'server', channelId: 'channel', ...item }))),
    icon: () => row().find((node) => node.attributes?.class?.includes('permission-lv-')).attributes.class,
  };
}

test('the channel setting can remove a server admin who also manages the channel', async (t) => {
  for (const inChannel of [ChannelMod, ChannelAdmin]) {
    const setting = await openSetting(t, { viewer: ServerOwner, inServer: ServerAdmin, inChannel });
    assert.deepEqual(roleItems(await setting.open()), ['unset-server-admin']);
    await setting.click('unset-server-admin');
    assert.deepEqual(sent, [['editServerPermission', { userId: 'other', serverId: 'server', update: { permissionLevel: Member } }]]);
  }
});

test('the channel setting follows a role in the server that changes while it is open', async (t) => {
  const setting = await openSetting(t, { viewer: ServerOwner, inServer: Member, inChannel: ChannelAdmin });
  const asChannelAdmin = ['unset-channel-admin', 'set-server-admin'];
  assert.deepEqual(roleItems(await setting.open()), asChannelAdmin);
  await setting.receive('serverMemberUpdate', { update: { properties: { serverPermissionLevel: ServerAdmin } } });
  assert.deepEqual(roleItems(await setting.open()), ['unset-server-admin']);
  await setting.receive('serverMemberUpdate', { update: { properties: { serverPermissionLevel: Member } } });
  assert.deepEqual(roleItems(await setting.open()), asChannelAdmin);
});

test('the channel setting leaves the role alone when it changes for someone else or in another server', async (t) => {
  const setting = await openSetting(t, { viewer: ServerOwner, inServer: Member, inChannel: ChannelAdmin });
  const update = { properties: { serverPermissionLevel: ServerAdmin } };
  await setting.receive('serverMemberUpdate', { userId: 'third', update });
  await setting.receive('serverMemberUpdate', { serverId: 'another', update });
  assert.deepEqual(roleItems(await setting.open()), ['unset-channel-admin', 'set-server-admin']);
});

test('the channel setting has nothing to manage for someone with the same role in the server', async (t) => {
  const setting = await openSetting(t, { viewer: ServerAdmin, inServer: ServerAdmin, inChannel: ChannelAdmin });
  assert.deepEqual((await setting.open()).labels, ['direct-message', 'view-profile']);
});

test('the channel setting lists people by their role in the channel, also when the one in the server changes', async (t) => {
  const setting = await openSetting(t, { viewer: ServerOwner, inServer: Member, inChannel: ChannelMod });
  const shown = () => [setting.icon(), textOf(setting.row().childNodes[1])];
  const before = shown();
  assert.match(before[0], /permission-lv-3$/);
  await setting.receive('serverMemberUpdate', { update: { properties: { serverPermissionLevel: ServerAdmin } } });
  assert.deepEqual(shown(), before);
  await setting.receive('channelMemberUpdate', { update: { properties: { channelPermissionLevel: Guest } } });
  assert.ok(!setting.row());
});
