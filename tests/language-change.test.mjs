// What is on the screen changes with the language, also in rows that are only drawn again when their own data changes.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { act, createElement } from 'react';
import ts from 'typescript';

import { actions, draw, getDefaultServer, getDefaultUser, openWindow, store } from './window-stubs.mjs';

const { default: i18next } = await import('i18next');
const { initReactI18next } = await import('react-i18next');
const { getDefaultChannel } = await import('@/utils/default');
const { default: FriendActivity } = await import('@/components/views/pages/friend/FriendActivity');
const { Permission } = await import('@/types');
const SRC_DIR = fileURLToPath(new URL('../src/', import.meta.url));
const parse = (file) => ts.createSourceFile(file, readFileSync(join(SRC_DIR, file), 'utf8'), ts.ScriptTarget.Latest, true, file.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS);

const find = (node, isMatch, found = []) => {
  if (isMatch(node)) found.push(node);
  ts.forEachChild(node, (child) => void find(child, isMatch, found));
  return found;
};

const isCallOf = (names) => (node) => ts.isCallExpression(node) && ts.isIdentifier(node.expression) && names.includes(node.expression.text);

// The names under which a file has the t of i18next, which does not tell a component about another language.
const importsOfT = (source) =>
  find(source, ts.isImportDeclaration)
    .filter(({ moduleSpecifier }) => moduleSpecifier.text === 'i18next')
    .flatMap((statement) => find(statement, ts.isImportSpecifier))
    .filter(({ name, propertyName }) => (propertyName ?? name).text === 't')
    .map(({ name }) => name.text);

// The functions that translate on their own.
const TRANSLATING = find(parse('utils/language.ts'), ts.isFunctionDeclaration)
  .filter((declaration) => !declaration.parameters.some(({ name }) => name.getText() === 't') && find(declaration, isCallOf(['t'])).length)
  .map(({ name }) => name.text);

const isFunction = (node) => ts.isArrowFunction(node) || ts.isFunctionExpression(node) || ts.isFunctionDeclaration(node);

// The component that a node is drawn by: the closest function that has a name with a capital letter, straight or through React.memo.
function componentOf(node) {
  for (let current = node; current; current = current.parent) {
    if (!isFunction(current)) continue;
    let holder = current.name ? current : current.parent;
    while (ts.isCallExpression(holder)) holder = holder.parent;
    const name = holder.name && ts.isIdentifier(holder.name) ? holder.name.text : '';
    if (/^[A-Z]/.test(name)) return { name, body: current };
  }

  return null;
}

test('every component that shows a translated text is drawn again when the language changes', () => {
  assert.ok(TRANSLATING.includes('getPermissionText'));
  const missing = [];

  for (const file of readdirSync(SRC_DIR, { recursive: true }).filter((name) => name.endsWith('.tsx'))) {
    const source = parse(file);

    for (const call of find(source, isCallOf([...TRANSLATING, ...importsOfT(source)]))) {
      const component = componentOf(call);
      if (!component) continue;
      const hasHook = find(component.body, isCallOf(['useTranslation'])).some((hook) => componentOf(hook).body === component.body);
      if (!hasHook) missing.push(`${file}: ${component.name} calls ${call.expression.text}`);
    }
  }

  assert.deepEqual([...new Set(missing)], []);
});

const TEXTS = {
  'zh-TW': { 'member': '會員', 'channel-mod': '頻道管理員', 'minutes-ago': '{{0}} 分鐘前' },
  'en-US': { 'member': 'Member', 'channel-mod': 'Channel manager', 'minutes-ago': '{{0}} minutes ago' },
};

await i18next.use(initReactI18next).init({ lng: 'zh-TW', resources: Object.fromEntries(Object.entries(TEXTS).map(([locale, translation]) => [locale, { translation }])) });

const properties = {
  serverId: 'server',
  nickname: null,
  contribution: 0,
  joinedAt: 1,
  serverBlockedUntil: 0,
  channelBlockedUntil: 0,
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
