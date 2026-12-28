import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { test } from 'node:test';
import { act, createElement } from 'react';

import { Node, document } from './dom-stubs.mjs';

const noop = () => {};

// Only the popup itself is under test; its cards, state, actions and translations are replaced.
const STUBS = {
  'next/image': 'export default () => null;',
  'react-i18next': 'export const initReactI18next = { type: "3rdParty", init: () => {} }; export const useTranslation = () => ({ t: (key) => key });',
  'react-redux': 'export const shallowEqual = (a, b) => JSON.stringify(a) === JSON.stringify(b);',
  '@/hooks/useStore': 'export const useAppSelector = (selector) => selector(globalThis.__state);',
  '@/hooks/useCountries': "export const useCountries = () => ({ countries: ['Taiwan'] });",
  '@/providers/ContextMenu': 'export const useContextMenu = () => ({ showEmojiPicker: () => {} }); export default ({ children }) => children;',
  '@/main/ipc': 'export const window = { minimize: () => {}, close: () => {} }; export const popup = { close: () => {} }; export const server = { select: () => {} }; export const api = {};',
  '@/actions':
    'export const openImageCropper = () => {}; export const openAlertDialog = () => {}; export const editUser = (update) => void globalThis.__edited.push(update); export const openApplyFriend = () => {}; export const openDirectMessage = () => {}; export const openErrorDialog = () => {};',
  '@/utils': 'export const objectDiff = (next, previous) => Object.fromEntries(Object.entries(next).filter(([key, value]) => value !== previous[key]));',
  '@/utils/show-failure': 'export const showFailure = () => {};',
  '@/constants': 'export const MAX_FILE_SIZE = 5242880; export const DEFAULT_USER_AVATAR_URL = "/default/userAvatar.svg"; export const DEFAULT_SERVER_AVATAR_URL = "/default/serverAvatar.svg";',
  '@/components/features/level-icon': 'export default () => null;',
  '@/components/features/badge-item': 'export default () => null;',
};

registerHooks({
  resolve: (specifier, context, nextResolve) => (STUBS[specifier] ? { url: `stub:${specifier}`, format: 'module', shortCircuit: true } : nextResolve(specifier, context)),
  load: (url, context, nextLoad) => {
    if (url.startsWith('stub:')) return { format: 'module', source: STUBS[url.slice('stub:'.length)], shortCircuit: true };
    if (url.endsWith('.css')) return { format: 'module', source: '', shortCircuit: true };
    return nextLoad(url, context);
  },
});

// React looks up an option's value and selects it by that property; a browser clears the other options when one is selected.
const createDomElement = document.createElement;
document.createElement = (name) => {
  const node = createDomElement(name);
  if (node.nodeName === 'OPTION') {
    Object.defineProperty(node, 'value', { configurable: true, get: () => node.attributes?.value });
  }
  return node;
};
Object.defineProperty(Node.prototype, 'selected', {
  configurable: true,
  get() {
    return this._selected === true;
  },
  set(selected) {
    this._selected = selected === true;
    if (this._selected && this.parentNode) for (const option of this.parentNode.options) if (option !== this) option._selected = false;
  },
});

globalThis.__edited = [];
window.ipcRenderer = new Proxy({ getStoreState: () => null }, { get: (calls, name) => calls[name] ?? (() => noop) });
window.electronLog = { info: noop, warn: noop, error: noop };

const { createRoot } = await import('react-dom/client');
const { default: UserInfoPopup } = await import('@/components/views/popups/user-info');

const settle = async () => {
  for (let i = 0; i < 10; i++) await new Promise((resolve) => setImmediate(resolve));
};

const textOf = (node) => node.childNodes.map(textOf).join('') || node.nodeValue || node.textContent || '';
const hasClass = (node, name) => node.attributes?.class?.split(' ').includes(name);
const selectedValue = (picker) => {
  const option = picker.options.find((node) => node.selected === true);
  return option ? (option.value ?? option.attributes?.value) : undefined;
};

const savedUser = (overrides = {}) => ({
  userId: 'me',
  name: 'Alice',
  displayId: 'alice',
  avatar: '',
  avatarUrl: '/default/userAvatar.svg',
  signature: '',
  about: '',
  country: 'Taiwan',
  level: 0,
  vip: 0,
  xp: 0,
  requiredXp: 0,
  birthYear: 2000,
  birthMonth: 1,
  birthDay: 31,
  isVerified: false,
  status: 'online',
  gender: 'male',
  badges: [],
  currentServerId: null,
  currentChannelId: null,
  globalPermissionLevel: 0,
  isEmailVerified: false,
  ...overrides,
});

async function openPopup(t, user) {
  globalThis.__edited = [];
  globalThis.__state = { user: { data: user }, friends: { data: [] }, servers: { data: [] } };
  for (const method of ['log', 'info', 'warn', 'error']) t.mock.method(console, method, noop);
  const container = document.body.appendChild(new Node(1, 'DIV'));
  const root = createRoot(container);
  const targetServers = { recentServers: [], joinedServers: [], favoriteServers: [] };
  await act(async () => {
    root.render(createElement(UserInfoPopup, { id: 'popup', target: user, targetServers }));
    await settle();
  });

  t.after(async () => {
    await act(async () => root.unmount());
    document.body.removeChild(container);
  });

  const field = (name) => container.find((node) => node.attributes?.name === name || node.name === name);
  const select = (id) => container.find((node) => node.attributes?.id === id);
  const button = (label) => container.find((node) => node.nodeType === 1 && node.ownText === label);

  return {
    container,
    field,
    select,
    button,
    click: (label) =>
      act(async () => {
        button(label).dispatch('click');
        await settle();
      }),
    write: (name, value) =>
      act(async () => {
        const input = field(name);
        input.value = value;
        input.dispatch('input');
        await settle();
      }),
    choose: (id, value) =>
      act(async () => {
        const picker = select(id);
        picker.value = String(value);
        picker.dispatch('change');
        await settle();
      }),
  };
}

test('a nickname that is empty after trimming disables confirm and sends nothing', async (t) => {
  const popup = await openPopup(t, savedUser());
  await popup.click('edit-profile');
  assert.ok(!hasClass(popup.button('confirm'), 'disabled'));

  await popup.write('name', '   ');
  assert.ok(hasClass(popup.button('confirm'), 'disabled'));
  await popup.click('confirm');
  assert.deepEqual(globalThis.__edited, []);

  await popup.write('name', 'Bob');
  assert.ok(!hasClass(popup.button('confirm'), 'disabled'));
});

test('day options follow the edited month and an impossible day is clamped', async (t) => {
  const popup = await openPopup(t, savedUser());
  await popup.click('edit-profile');
  assert.equal(popup.select('birthDay').options.length, 31);

  await popup.choose('birthMonth', 2);
  assert.equal(popup.select('birthDay').options.length, 29);
  assert.equal(selectedValue(popup.select('birthDay')), '29');
});

test('editing the year to a future date moves it back to the nearest valid date', async (t) => {
  const now = new Date();
  if (now.getMonth() === 11 && now.getDate() === 31) return;

  const popup = await openPopup(t, savedUser({ birthYear: 2000, birthMonth: 12, birthDay: 31 }));
  await popup.click('edit-profile');
  await popup.choose('birthYear', now.getFullYear());
  assert.equal(selectedValue(popup.select('birthYear')), String(now.getFullYear()));
  assert.equal(selectedValue(popup.select('birthMonth')), String(now.getMonth() + 1));
  assert.equal(selectedValue(popup.select('birthDay')), String(now.getDate()));
});

test('cancelling an edit and opening it again shows the saved details', async (t) => {
  const user = savedUser();
  const popup = await openPopup(t, user);
  await popup.click('edit-profile');
  await popup.write('name', 'Changed');
  await popup.choose('birthMonth', 2);
  await popup.choose('birthYear', 2001);
  await popup.click('cancel');

  assert.equal(popup.container.find((node) => node.ownText === 'Alice') !== null, true);
  await popup.click('edit-profile');
  assert.equal(popup.field('name').value, 'Alice');
  assert.equal(selectedValue(popup.select('birthYear')), '2000');
  assert.equal(selectedValue(popup.select('birthMonth')), '1');
  assert.equal(selectedValue(popup.select('birthDay')), '31');
});
