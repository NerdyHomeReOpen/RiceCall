import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { test } from 'node:test';
import { act, createElement } from 'react';

import { Node, document } from './dom-stubs.mjs';

const noop = () => {};

// These need a real browser.
const STUBS = {
  '@tiptap/react': `export * from "${import.meta.resolve('@tiptap/react')}"; export const useEditor = () => null; export const EditorContent = () => null;`,
  'next/image': 'export default () => null;',
  'dompurify': `export { default } from "${import.meta.resolve('./dompurify-stub.mjs')}";`,
  '@/providers/ImageViewer': 'export const useImageViewer = () => ({ selectImage: () => {} });',
};

registerHooks({
  resolve: (specifier, context, nextResolve) => (STUBS[specifier] ? { url: `stub:${specifier}`, format: 'module', shortCircuit: true } : nextResolve(specifier, context)),
  load: (url, context, nextLoad) => {
    if (url.startsWith('stub:')) return { format: 'module', source: STUBS[url.slice('stub:'.length)], shortCircuit: true };
    if (url.endsWith('.css')) return { format: 'module', source: '', shortCircuit: true };
    return nextLoad(url, context);
  },
});

const LOCALES = {
  'zh-TW': {
    app: {
      'confirm': '確定',
      'lobby': '大廳',
      '小明': '別的翻譯',
      'edit-channel': '編輯頻道',
      'create-server': '建立語音群',
      'confirm-delete-channel': '確定要刪除頻道 {{0}} 嗎',
      'move-to-new-channel': '從[{{0}}]到[{{1}}]',
      'chat-history-channel': '{{0}} 的紀錄',
    },
    message: { 'kicked-from-channel': '你被移出 {{channel}}' },
  },
  'en-US': { app: { 'confirm': 'Confirm', 'lobby': 'Lounge', 'create-server': 'Create server' } },
};

// Each of these reads as something else when it is translated: a key, a namespace and a key, a nested key, a placeholder, the key of the lobby.
const NAMES = ['confirm', '米飯:小明', '$t(confirm)', '{{0}}', 'lobby'];

let dialogs = [];
let initialData = {};

window.ipcRenderer = new Proxy(
  {
    openPopup: (type, id, data) => void dialogs.push({ type, data }),
    getInitialData: () => initialData,
    getStoreState: () => null,
    getFontList: () => [],
    fetchChannelMessages: async () => ({ ok: true, data: { messages: [], total: 0, page: 1, pageSize: 10 } }),
    askPopup: async (type, id, data) => {
      dialogs.push({ type, data });
      return null;
    },
  },
  { get: (calls, name) => calls[name] ?? (String(name).startsWith('fetch') ? async () => ({ ok: true, data: [] }) : () => noop) },
);

window.electronLog = { info: noop, warn: noop, error: noop };
Object.assign(globalThis.navigator, { userAgent: 'Electron', mediaDevices: { enumerateDevices: async () => [], addEventListener: noop, removeEventListener: noop } });
Node.prototype.scrollTo = noop;

const { createRoot } = await import('react-dom/client');
const { Provider } = await import('react-redux');
const { default: i18next, t: translate } = await import('i18next');
const { initReactI18next } = await import('react-i18next');
const { eventEmitter } = await import('@/main/event');
const { default: PopupPage } = await import('@/app/popup/page');
const { default: ContextMenuProvider, useContextMenu } = await import('@/providers/ContextMenu');
const { default: InAppPopupProvider } = await import('@/providers/InAppPopup');
const { default: LocateMeProvider } = await import('@/providers/LocateMe');
const { default: SoundPlayerProvider } = await import('@/providers/SoundPlayer');
const { default: PopupHeader } = await import('@/components/layout/popup-header');
const { default: MaximizedPopup } = await import('@/components/features/maximized-popup');
const { default: ChannelTab } = await import('@/components/views/pages/server/ChannelTab');
const { default: ServerPageSidebar } = await import('@/components/views/pages/server/ServerPageSidebar');
const { useFriendTabContextMenu } = await import('@/hooks/context-menus/useFriendTabContextMenu');
const { buildPopup } = await import('@/components/views/popups/popup-registry');
const { deleteChannel } = await import('@/actions');
const { setChannelEvents, setChannels, setCurrentChannel, setCurrentServer, setUser, store } = await import('@/store');
const { getDefaultChannel, getDefaultFriendGroup, getDefaultServer, getDefaultUser } = await import('@/utils/default');
const { toOpenData } = await import('./window-records.mjs');
const { startI18n } = await import('@/utils/i18n');

await startI18n('zh-TW', async ({ locale, namespace }) => ({ ok: true, data: LOCALES[locale]?.[namespace] ?? {} }), [initReactI18next]);

const settle = async () => {
  for (let i = 0; i < 10; i++) await new Promise((resolve) => setImmediate(resolve));
};

const textOf = (node) => node.childNodes.map(textOf).join('') || node.nodeValue || node.textContent || '';

const perform = (run) =>
  act(async () => {
    run();
    await settle();
  });

async function show(t, screen) {
  for (const method of ['log', 'info', 'warn', 'error']) t.mock.method(console, method, noop);
  const container = document.body.appendChild(new Node(1, 'DIV'));
  const root = createRoot(container);
  const children = [ContextMenuProvider, SoundPlayerProvider, LocateMeProvider].reduceRight((child, Wrapper) => createElement(Wrapper, null, child), screen);
  await perform(() => root.render(createElement(Provider, { store }, children)));

  t.after(async () => {
    await perform(() => root.unmount());
    document.body.removeChild(container);
    await perform(() => i18next.changeLanguage('zh-TW'));
  });

  return container;
}

// The window for private messages has a title of its own.
const titleOf = (container) => textOf(container.find((node) => node.nodeName === 'H1') ?? container.find((node) => node.attributes?.['data-popup-type']).childNodes[0]);

const server = getDefaultServer({ serverId: 'server', name: 'Server', lobbyId: 'lobby-id' });
const channel = getDefaultChannel({ channelId: 'channel', serverId: 'server', name: 'Channel' });
const lobby = getDefaultChannel({ channelId: 'lobby-id', serverId: 'server', name: 'lobby', isLobby: true });

const NAMED_POPUPS = {
  channelSetting: (name) => ({ server, channel: { ...channel, name } }),
  serverSetting: (name) => ({ server: { ...server, name } }),
  directMessage: (name) => ({ target: getDefaultUser({ userId: 'other', name }) }),
  userInfo: (name) => ({ target: getDefaultUser({ userId: 'other', name }) }),
};

// The web version shows every popup in the page; the desktop opens a window that shows one.
const VERSIONS = {
  web: async (t, type, data) => {
    const container = await show(t, createElement(InAppPopupProvider));
    await perform(() => eventEmitter.emit('open-popup', type, type, toOpenData(type, data)));
    await act(settle);
    return container;
  },
  desktop: async (t, type, data) => {
    initialData = toOpenData(type, data);
    window.location.search = `?type=${type}&id=${type}`;
    const container = await show(t, createElement(PopupPage));
    await act(settle);
    return container;
  },
};

for (const [version, open] of Object.entries(VERSIONS)) {
  for (const type of ['channelSetting', 'serverSetting', 'directMessage']) {
    test(`${version}, ${type}: the title is the name as it was typed`, async (t) => {
      for (const name of NAMES) assert.equal(titleOf(await open(t, type, NAMED_POPUPS[type](name))), name);
    });
  }

  test(`${version}: the setting of the lobby has the translated name as its title, in the language chosen while it is open`, async (t) => {
    const container = await open(t, 'channelSetting', { server, channel: lobby });
    assert.equal(titleOf(container), '大廳');
    await perform(() => i18next.changeLanguage('en-US'));
    assert.equal(titleOf(container), 'Lounge');
  });

  test(`${version}: a popup without a name keeps its translated title, in the language chosen while it is open`, async (t) => {
    const container = await open(t, 'createServer', {});
    assert.equal(titleOf(container), '建立語音群');
    await perform(() => i18next.changeLanguage('en-US'));
    assert.equal(titleOf(container), 'Create server');
  });

  test(`${version}: a name stays the same when the language changes`, async (t) => {
    const container = await open(t, 'channelSetting', NAMED_POPUPS.channelSetting('confirm'));
    await perform(() => i18next.changeLanguage('en-US'));
    assert.equal(titleOf(container), 'confirm');
  });
}

test('the user info popup, which shows no title bar, has the name as its title too', async (t) => {
  for (const name of NAMES) {
    const container = await VERSIONS.web(t, 'userInfo', NAMED_POPUPS.userInfo(name));
    await perform(() => eventEmitter.emit('minimize-popup', 'userInfo'));
    assert.equal(textOf(container.find((node) => node.nodeName === 'BUTTON' && node.attributes['data-tooltip'] === name)), name);
  }
});

test('a popup has no title until it knows the name, and its general one for something without a name', () => {
  const { getTitle } = buildPopup('channelSetting', { type: 'channelSetting', data: {} });

  assert.deepEqual(
    [null, '', 'Room'].map((name) => getTitle(translate, name)),
    ['', '編輯頻道', 'Room'],
  );
});

test('the button of a minimised popup shows the name as it was typed', async (t) => {
  for (const name of NAMES) {
    const container = await VERSIONS.web(t, 'channelSetting', NAMED_POPUPS.channelSetting(name));
    await perform(() => eventEmitter.emit('minimize-popup', 'channelSetting'));
    const button = container.find((node) => node.nodeName === 'BUTTON' && node.attributes['data-tooltip'] !== undefined);
    assert.deepEqual([button.attributes['data-tooltip'], textOf(button)], [name, name]);
  }
});

test('the button of a minimised popup changes with the language', async (t) => {
  const container = await VERSIONS.web(t, 'channelSetting', { server, channel: lobby });
  await perform(() => eventEmitter.emit('minimize-popup', 'channelSetting'));
  await perform(() => i18next.changeLanguage('en-US'));
  const button = container.find((node) => node.nodeName === 'BUTTON' && node.attributes['data-tooltip'] !== undefined);
  assert.deepEqual([button.attributes['data-tooltip'], textOf(button)], ['Lounge', 'Lounge']);
});

test('the title bar and the button of a minimised popup do not translate the title they are given', async (t) => {
  for (const title of NAMES) {
    assert.equal(titleOf(await show(t, createElement(PopupHeader, { title, buttons: [], popupType: 'channelSetting' }))), title);
    const button = (await show(t, createElement(MaximizedPopup, { id: 'popup', title, buttons: [] }))).find((node) => node.nodeName === 'BUTTON');
    assert.deepEqual([button.attributes['data-tooltip'], textOf(button)], [title, title]);
  }
});

const fieldOf = (container, name) => container.find((node) => node.attributes?.name === name || node.name === name);

const PLACES = {
  'the channel list': { open: (t, shown) => show(t, createElement(ChannelTab, { channel: shown, initialViewMode: 'users' })) },
  'the current channel': { open: (t) => show(t, createElement(ServerPageSidebar)) },
  'the channel events': { open: (t) => VERSIONS.web(t, 'channelEvent', {}) },
  'the channel setting': {
    open: (t, shown) => VERSIONS.web(t, 'channelSetting', { server, channel: shown }),
    read: (container) => fieldOf(container, 'channel-name').value,
  },
  'the message history': {
    open: async (t) => {
      const container = await VERSIONS.web(t, 'chatHistory', {});
      const source = container.find((node) => node.nodeName === 'SELECT');
      source.value = 'channel';
      await perform(() => source.dispatch('change'));
      return container;
    },
  },
};

for (const [place, { open, read = textOf }] of Object.entries(PLACES)) {
  const enter = (shown) => {
    store.dispatch(setUser(getDefaultUser({ userId: 'me', currentServerId: 'server', currentChannelId: shown.channelId })));
    store.dispatch(setCurrentServer(server));
    store.dispatch(setCurrentChannel(shown));
    store.dispatch(setChannels([shown]));

    store.dispatch(
      setChannelEvents([{ ...getDefaultUser({ userId: 'other', name: 'Other' }), type: 'move', previousChannelId: shown.channelId, nextChannelId: shown.channelId, occurredAt: 1, properties: {} }]),
    );
  };

  test(`${place}: a channel has its name as it was typed, also when it is called like the lobby`, async (t) => {
    for (const name of NAMES) {
      const shown = { ...channel, name };
      enter(shown);
      const text = read(await open(t, shown));
      assert.ok(text.includes(name), `${name}: ${text}`);
      assert.doesNotMatch(text, /大廳/);
    }
  });

  // The name in the database is not what tells the lobby apart.
  test(`${place}: the lobby has its translated name, whatever it is called in the database`, async (t) => {
    for (const name of ['lobby', 'Lobby', 'confirm']) {
      const shown = { ...lobby, name };
      enter(shown);
      const text = read(await open(t, shown));
      assert.match(text, /大廳/);
      assert.ok(!text.includes(name), `${name}: ${text}`);
    }
  });

  test(`${place}: the name of the lobby changes with the language`, async (t) => {
    enter(lobby);
    const container = await open(t, lobby);
    await perform(() => i18next.changeLanguage('en-US'));
    assert.match(read(container), /Lounge/);
    assert.doesNotMatch(read(container), /大廳/);
  });
}

const readDialog = async (t, type, data) => textOf(await VERSIONS.web(t, type, data));

test('a question about a channel shows its name as it was typed', async (t) => {
  for (const name of NAMES) {
    dialogs = [];
    deleteChannel('server', 'channel', name);
    const text = await readDialog(t, dialogs[0].type, dialogs[0].data);
    assert.ok(text.includes(`確定要刪除頻道 ${name} 嗎`), `${name}: ${text}`);
  }
});

test('a dialog from Main Service is still translated, with the names in it as they were typed', async (t) => {
  for (const name of NAMES) {
    const text = await readDialog(t, 'dialogAlert', { message: 'message:kicked-from-channel', parameter: { channel: name } });
    assert.ok(text.includes(`你被移出 ${name}`), `${name}: ${text}`);
  }
});

test('the menu that moves a friend to another group shows the names of the groups as they were typed', async (t) => {
  const friend = { ...getDefaultUser({ userId: 'other' }), properties: { note: '', friendGroupId: null, relationStatus: 2, isBlocked: false } };
  const friendGroups = NAMES.map((name) => getDefaultFriendGroup({ friendGroupId: `group-${name}`, name }));
  let menu;

  const Screen = () => {
    const { buildContextMenu } = useFriendTabContextMenu({
      user: getDefaultUser({ userId: 'me' }),
      friend,
      friendGroups,
      defaultFriendGroup: getDefaultFriendGroup(),
      currentServer: getDefaultServer(),
      canJoinFriendServer: false,
      onJoinFriendServer: () => {},
    });

    const { showContextMenu } = useContextMenu();
    menu = { open: () => showContextMenu(0, 0, 'right-bottom', buildContextMenu()) };
    return null;
  };

  const container = await show(t, createElement(Screen));
  await perform(() => menu.open());
  const groups = () => container.find((node) => node.attributes?.['data-has-submenu'] && textOf(node).startsWith('edit-friend-friend-group'));
  await perform(() => groups().dispatch('mouseover'));
  assert.deepEqual(groups().childNodes.at(-1).childNodes.map(textOf), NAMES);
});

// Taken for a key, the first would become another text, and the second would lose what stands before the colon.
for (const menuName of ['showContextMenu', 'showMicContextMenu', 'showNotificationMenu']) {
  test(`${menuName}: an entry shows its text as it is`, async (t) => {
    let menu;

    const Screen = () => {
      menu = useContextMenu();
      return null;
    };

    const container = await show(t, createElement(Screen));
    const texts = ['confirm', 'Now:confirm'];
    const items = texts.map((label) => ({ id: label, label }));
    await perform(() => menu[menuName](0, 0, 'right-bottom', items));
    assert.equal(textOf(container), texts.join(''));
  });
}
