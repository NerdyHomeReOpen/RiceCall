// Sentences with something else in them are translated as a whole, so that every language has its own order of words.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { act, createElement } from 'react';

import { calls, draw, getDefaultServer, getDefaultUser, openWindow } from './window-stubs.mjs';

const { default: i18next, t } = await import('i18next');
const { initReactI18next } = await import('react-i18next');
const { default: ActionLink } = await import('@/components/features/action-link');
const { default: ChannelBlacklistPage } = await import('@/components/views/popups/channel-setting/BlacklistPage');
const { default: ServerBlacklistPage } = await import('@/components/views/popups/server-setting/BlacklistPage');
const { default: SoundPlayerProvider } = await import('@/providers/SoundPlayer');
const { buildPopup } = await import('@/components/views/popups/popup-registry');
const { getDefaultChannel } = await import('@/utils/default');
const { startI18n } = await import('@/utils/i18n');
const { getFormatTimestamp } = await import('@/utils/language');

// The second language has everything in another place of the sentence.
const LOCALES = {
  'zh-TW': {
    'in-server': '在 {{0}}',
    'until-date': '直至 {{0}}',
    'yesterday-at': '昨天 {{0}}',
    'status-auto-idle-label': '無動作 <0/> 分鐘，切換離開',
    'members-only-server-apply-label': '如需訪問，請 <0>申請會員</0>。',
    'server-invitation-text': '我正在 <0/> 樂翻天！',
    'hidden-recent-servers': '對方沒有對外\n公開最近訪問',
    'hidden-joined-servers': '對方沒有對外\n公開加入的群',
    'hidden-favorite-servers': '對方沒有對外\n公開收藏的群',
    'official-user': '本人是 <0>官方人員</0>',
  },
  'tr-TR': {
    'in-server': '{{0}} grubunda',
    'until-date': '{{0}} tarihine kadar',
    'yesterday-at': 'Dün {{0}}',
    'status-auto-idle-label': '<0/> dakika sonra Boşta',
    'members-only-server-apply-label': '<0>Üyelik başvurusu</0> yapın.',
    'server-invitation-text': '<0/> grubunda çok eğleniyorum.',
    'hidden-joined-servers': 'Bu kullanıcı\ngruplarını göstermiyor',
    'official-user': '<0>Resmi ekip</0> üyesiyim',
  },
};

await startI18n('zh-TW', async ({ locale, namespace }) => ({ ok: true, data: (namespace === 'app' && LOCALES[locale]) || {} }), [initReactI18next]);

const speak = (locale) => act(async () => void (await i18next.changeLanguage(locale)));

test.afterEach(() => i18next.changeLanguage('zh-TW'));

// Each of these reads as something else when it is taken for a part of the sentence.
const NAMES = ['Group', '<0>Group</0>', '<0/>', '{{0}}', '$t(confirm)', '<b>Group</b>', '米飯:小明', '&lt;b&gt;'];

const other = getDefaultUser({ userId: 'other', name: 'Other' });
const withClass = (page, name) => page.all((node) => node.attributes.class?.split(' ').includes(name));

test('the group of the user is in the sentence as it is called', async () => {
  for (const name of NAMES) assert.equal(t('in-server', { 0: name }), `在 ${name}`);
  await i18next.changeLanguage('tr-TR');
  for (const name of NAMES) assert.equal(t('in-server', { 0: name }), `${name} grubunda`);
});

test('an invitation has the name of the group where the language wants it, as it is called', async (t) => {
  for (const name of NAMES) {
    window.ipcRenderer.searchServer = async () => ({ ok: true, data: [getDefaultServer({ serverId: 'server', displayId: '1', name })] });
    const page = await draw(t, createElement(ActionLink, { href: 'ricecall://join?serverDisplayId=1' }));
    const [shown] = page.all((node) => node.nodeName === 'BDI' && node.ownText === name);
    assert.ok(shown.attributes.class.includes('text-text-link'), name);
    assert.ok(page.text().includes(`我正在 ${name} 樂翻天！ join-server`), page.text());
    await speak('tr-TR');
    assert.ok(page.text().includes(`${name} grubunda çok eğleniyorum. join-server`), page.text());
    await speak('zh-TW');
  }
});

test('the field for the minutes stays the same one when the language puts it in another place', async (t) => {
  const { systemSettings, userSettings } = { systemSettings: { statusAutoIdleMinutes: 10, isStatusAutoIdleEnabled: true }, userSettings: { userId: 'me' } };
  const popup = buildPopup('systemSetting', { type: 'systemSetting', data: { userId: 'me', systemSettings, userSettings } });
  const page = await draw(t, createElement(SoundPlayerProvider, null, popup.node()));
  const field = page.field('status-auto-idle-minutes');
  const row = () => page.all((node) => node.childNodes.includes(field))[0];
  const words = () => row().childNodes.map((node) => (node === field ? '[ ]' : node.nodeValue));
  assert.deepEqual([words(), row().attributes.dir], [['無動作 ', '[ ]', ' 分鐘，切換離開'], 'auto']);
  await page.write('status-auto-idle-minutes', '25');
  field.focus();

  for (const [locale, expected] of [
    ['tr-TR', ['[ ]', ' dakika sonra Boşta']],
    ['zh-TW', ['無動作 ', '[ ]', ' 分鐘，切換離開']],
  ]) {
    await speak(locale);
    assert.equal(page.field('status-auto-idle-minutes'), field);
    assert.deepEqual([document.activeElement === field, field.value], [true, '25']);
    assert.deepEqual(words(), expected);
  }
});

test('the link to apply is the marked part of the sentence, and only that', async (t) => {
  const page = await openWindow(t, 'membersOnlyServer', { userId: 'me', serverId: 'server' });
  const link = () => page.all((node) => node.nodeName === 'BUTTON');

  for (const [locale, part, sentence] of [
    ['zh-TW', '申請會員', '如需訪問，請 申請會員。'],
    ['tr-TR', 'Üyelik başvurusu', 'Üyelik başvurusu yapın.'],
  ]) {
    await speak(locale);

    assert.deepEqual(
      link().map((node) => node.ownText),
      [part],
    );

    assert.ok(page.text().includes(sentence), page.text());
  }

  await page.click(link()[0]);
  assert.deepEqual(calls.opened, ['applyMember']);
});

test('the private chat with somebody of the staff marks who they are', async (t) => {
  const page = await openWindow(t, 'directMessage', { target: { ...other, isVerified: true } });
  assert.deepEqual([withClass(page, 'text-text-official').map((node) => node.ownText), page.text().includes('本人是 官方人員')], [['官方人員'], true]);
  await speak('tr-TR');
  assert.deepEqual([withClass(page, 'text-text-official').map((node) => node.ownText), page.text().includes('Resmi ekip üyesiyim')], [['Resmi ekip'], true]);
});

test('the profile says in two lines that the groups are hidden', async (t) => {
  const page = await openWindow(t, 'userInfo', { target: other, targetServers: { recentServers: null, joinedServers: null, favoriteServers: null } });
  const tips = () => withClass(page, 'profile-tip').map((node) => node.childNodes.map((line) => line.ownText));

  assert.deepEqual(tips(), [
    ['對方沒有對外', '公開最近訪問'],
    ['對方沒有對外', '公開加入的群'],
  ]);

  await speak('tr-TR');
  assert.deepEqual(tips()[1], ['Bu kullanıcı', 'gruplarını göstermiyor']);
});

test('the end of a block and the time of yesterday are in the order of the language', async (t) => {
  const until = Date.now() + 86_400_000;

  const blocked = {
    ...other,
    properties: { serverId: 'server', channelId: 'channel', nickname: null, serverBlockedUntil: until, channelBlockedUntil: until, serverPermissionLevel: 1, channelPermissionLevel: 1 },
  };

  const server = getDefaultServer({ serverId: 'server' });
  const channel = getDefaultChannel({ channelId: 'channel', serverId: 'server' });
  const date = new Date(until).toLocaleString();
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  yesterday.setHours(7, 8, 9);

  for (const [locale, block, time] of [
    ['zh-TW', `直至 ${date}`, '昨天 07:08:09'],
    ['tr-TR', `${date} tarihine kadar`, 'Dün 07:08:09'],
  ]) {
    await speak(locale);

    for (const Page of [ServerBlacklistPage, ChannelBlacklistPage]) {
      const page = await draw(t, createElement(Page, { isVisible: true, server, channel, members: [blocked] }));
      assert.ok(page.text().includes(block), page.text());
    }

    assert.equal(getFormatTimestamp(yesterday.getTime()), time);
  }
});

// Without it, the parts of a sentence from right to left are put in a row from left to right.
test('a sentence with something else in it has the direction of its own words', async (t) => {
  window.ipcRenderer.searchServer = async () => ({ ok: true, data: [getDefaultServer({ displayId: '1', name: 'Group' })] });
  const chat = await openWindow(t, 'directMessage', { target: { ...other, isVerified: true } });
  const invitation = await draw(t, createElement(ActionLink, { href: 'ricecall://join?serverDisplayId=1' }));
  const around = (node) => node.parentNode.attributes.dir;
  assert.equal(around(withClass(chat, 'text-text-official')[0]), 'auto');
  assert.equal(around(invitation.all((node) => node.nodeName === 'BDI')[0]), 'auto');
});
