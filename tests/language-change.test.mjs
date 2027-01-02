// What is on the screen changes with the language, also in rows that are only drawn again when their own data changes.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { act, createElement } from 'react';

import { actions, draw, getDefaultServer, getDefaultUser, openWindow, store } from './window-stubs.mjs';

const { default: i18next } = await import('i18next');
const { initReactI18next } = await import('react-i18next');
const { getDefaultChannel } = await import('@/utils/default');
const { default: FriendActivity } = await import('@/components/views/pages/friend/FriendActivity');
const { useNotificationMenu } = await import('@/hooks/context-menus/useNotificationMenu');
const { useTextFieldContextMenu } = await import('@/hooks/context-menus/useTextFieldContextMenu');
const { useContextMenu } = await import('@/providers/ContextMenu');
const { Permission } = await import('@/types');

const TEXTS = {
  'zh-TW': { 'member': '會員', 'channel-mod': '頻道管理員', 'minutes-ago': '{{0}} 分鐘前', 'copy': '複製', 'no-unread-notify': '沒有通知' },
  'en-US': { 'member': 'Member', 'channel-mod': 'Channel manager', 'minutes-ago': '{{0}} minutes ago', 'copy': 'Copy', 'no-unread-notify': 'No notifications' },
};

await i18next.use(initReactI18next).init({ lng: 'zh-TW', resources: Object.fromEntries(Object.entries(TEXTS).map(([locale, translation]) => [locale, { translation }])) });

const properties = {
  serverId: 'server',
  nickname: null,
  contribution: 0,
  joinedAt: 1,
  serverBlockedUntil: 0,
  serverPermissionLevel: Permission.Member,
  channelPermissionLevel: Permission.ChannelMod,
};

const members = [{ ...getDefaultUser({ userId: 'other', name: 'Other' }), properties }];
const server = getDefaultServer({ serverId: 'server', properties: { ...getDefaultServer().properties, serverPermissionLevel: Permission.ServerOwner } });
const roles = (page) => page.all((node) => node.nodeName === 'TD' && node.ownText && node.ownText === node.attributes['data-tooltip']).map((node) => node.ownText);

const LISTS = {
  serverSetting: { data: { server }, texts: ['會員', 'Member'] },
  channelSetting: { data: { server, channel: getDefaultChannel({ channelId: 'channel', serverId: 'server' }) }, texts: ['頻道管理員', 'Channel manager'] },
};

for (const [type, { data, texts }] of Object.entries(LISTS)) {
  test(`${type}: the roles in the list change with the language while the window is open`, async (t) => {
    t.after(() => i18next.changeLanguage('zh-TW'));
    store.dispatch(actions.setUser(getDefaultUser({ userId: 'me' })));
    for (const name of ['fetchServerMembers', 'fetchChannelMembers']) window.ipcRenderer[name] = async () => ({ ok: true, data: members });
    const page = await openWindow(t, type, data);
    assert.deepEqual(roles(page), [texts[0]]);
    await act(async () => void (await i18next.changeLanguage('en-US')));
    assert.deepEqual(roles(page), [texts[1]]);
  });
}

test('the time of what a friend did changes with the language', async (t) => {
  t.after(() => i18next.changeLanguage('zh-TW'));
  const friendActivity = { activityId: 1, content: 'Hello', occurredAt: Date.now() - 180_000, user: getDefaultUser({ userId: 'other', name: 'Other' }) };
  const page = await draw(t, createElement(FriendActivity, { friendActivity }));
  assert.match(page.text(), /3 分鐘前/);
  await act(async () => void (await i18next.changeLanguage('en-US')));
  assert.match(page.text(), /3 minutes ago/);
});

const MENUS = {
  'the menu of a text field': {
    useMenu: () => {
      const { buildContextMenu } = useTextFieldContextMenu();
      const { showContextMenu } = useContextMenu();
      return () => showContextMenu(0, 0, 'right-bottom', buildContextMenu({ canCut: true, canCopy: true, canPaste: true, canDelete: true }));
    },
    texts: [/複製/, /Copy/],
  },
  'the list of notifications': {
    useMenu: () => {
      const { buildNotificationMenu } = useNotificationMenu({ friendApplications: [], memberInvitations: [] });
      const { showNotificationMenu } = useContextMenu();
      return () => showNotificationMenu(0, 0, 'right-bottom', buildNotificationMenu());
    },
    texts: [/沒有通知/, /No notifications/],
  },
};

for (const [name, { useMenu, texts }] of Object.entries(MENUS)) {
  test(`${name} is in the new language when it is opened after a change`, async (t) => {
    t.after(() => i18next.changeLanguage('zh-TW'));
    let open;

    // Drawn once, like a screen that nothing draws again when the language changes.
    const Screen = () => {
      open = useMenu();
      return null;
    };

    const page = await draw(t, createElement(Screen));
    await act(async () => open());
    assert.match(page.text(), texts[0]);
    await act(async () => void (await i18next.changeLanguage('en-US')));
    await act(async () => open());
    assert.match(page.text(), texts[1]);
    assert.doesNotMatch(page.text(), texts[0]);
  });
}
