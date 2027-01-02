// The fields of the system settings show what is really saved, and change nothing that they do not show.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { act, createElement } from 'react';

import { actions, calls, draw, getDefaultUser, openWindow, store, textOf } from './window-stubs.mjs';

const { default: SystemSettingPopup } = await import('@/components/views/popups/system-setting');
const { default: HotKeySettingPage } = await import('@/components/views/popups/system-setting/HotKeySettingPage');
const { default: SoundPlayerProvider } = await import('@/providers/SoundPlayer');
const MAC = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Electron/39.0.0';
const WINDOWS = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Electron/39.0.0';

const SOUNDS = [
  'isEnterVoiceChannelSoundEnabled',
  'isLeaveVoiceChannelSoundEnabled',
  'isStartSpeakingSoundEnabled',
  'isStopSpeakingSoundEnabled',
  'isReceiveDirectMessageSoundEnabled',
  'isReceiveChannelMessageSoundEnabled',
];

const HOT_KEYS = {
  defaultSpeakingKey: 'v',
  hotKeyOpenMainWindow: 'F1',
  hotKeyIncreaseVolume: 'PageUp',
  hotKeyDecreaseVolume: 'PageDown',
  hotKeyToggleSpeaker: 'Alt+m',
  hotKeyToggleMicrophone: 'Alt+v',
};

const device = (kind, deviceId, label) => ({ kind, deviceId, label });
const HEADSET = [device('audioinput', 'headset-in', 'Headset'), device('audiooutput', 'headset-out', 'Headset')];
const BUILT_IN = [device('audioinput', 'built-in-in', 'Built-in microphone'), device('audiooutput', 'built-in-out', 'Built-in speaker')];

function useUserAgent(t, userAgent) {
  const before = navigator.userAgent;
  navigator.userAgent = userAgent;
  t.after(() => (navigator.userAgent = before));
}

// Opens the window with these settings. `saved` has what the save button wrote.
async function openSettings(t, settings = {}, devices = BUILT_IN) {
  const listeners = new Set();
  const deviceListeners = new Set();
  const { addEventListener, removeEventListener } = window;
  const { mediaDevices } = navigator;
  let connected = devices;

  Object.assign(window, {
    addEventListener: (type, listener) => type === 'keydown' && listeners.add(listener),
    removeEventListener: (type, listener) => type === 'keydown' && listeners.delete(listener),
  });

  Object.assign(navigator, {
    mediaDevices: { enumerateDevices: async () => connected, addEventListener: (_, listener) => deviceListeners.add(listener), removeEventListener: (_, listener) => deviceListeners.delete(listener) },
  });

  t.after(() => {
    Object.assign(window, { addEventListener, removeEventListener });
    Object.assign(navigator, { mediaDevices });
  });

  const { systemSettings: api } = await import('@/main/system-settings');
  const saved = {};
  t.mock.method(api, 'set', (update) => void Object.assign(saved, update));

  const systemSettings = {
    fontSize: 12,
    statusAutoIdleMinutes: 10,
    updateCheckInterval: 300_000,
    updateChannel: 'latest',
    inputAudioDevice: '',
    outputAudioDevice: '',
    ...HOT_KEYS,
    ...Object.fromEntries(SOUNDS.map((name) => [name, true])),
    ...settings,
  };

  const page = await openWindow(t, 'systemSetting', { userSettings: { userId: 'me' }, systemSettings }, (element) => createElement(SoundPlayerProvider, null, element));
  await act(async () => {});
  const optionsOf = (name) => page.field(name).childNodes.filter((node) => node.nodeName === 'OPTION');

  return {
    ...page,
    saved: async () => {
      await page.click('save');
      return { ...saved };
    },
    press: (key, held = {}) =>
      act(async () => [...listeners].forEach((listener) => listener({ key, preventDefault: () => {}, ctrlKey: false, shiftKey: false, altKey: false, metaKey: false, ...held }))),
    choose: (name, value) =>
      act(async () => {
        page.field(name).value = value;
        page.field(name).dispatch('change');
      }),
    // The value that the select has, and the text that it shows for it.
    chosen: (name) =>
      optionsOf(name)
        .filter((node) => node.selected)
        .map((node) => [node.value ?? node.attributes.value, textOf(node)])[0],
    options: (name) => optionsOf(name).map(textOf),
    connect: (next) =>
      act(async () => {
        connected = next;
        deviceListeners.forEach((listener) => listener());
      }),
  };
}

for (const [name, setting, id] of [
  ['input-audio-device', 'inputAudioDevice', 'headset-in'],
  ['output-audio-device', 'outputAudioDevice', 'headset-out'],
]) {
  test(`${name}: a device that is gone is shown as one that is not known, and the default one can be chosen`, async (t) => {
    const page = await openSettings(t, { [setting]: id });
    assert.deepEqual(page.chosen(name), [id, 'unknown-device']);
    await page.choose(name, '');
    assert.equal(page.chosen(name)[0], '');
    assert.equal(page.options(name).length, 2);
    assert.deepEqual(await page.saved(), { [setting]: '' });
  });

  test(`${name}: a device that is there has its name, also when it comes while the window is open`, async (t) => {
    const page = await openSettings(t, { [setting]: id }, [...BUILT_IN, ...HEADSET]);
    assert.deepEqual(page.chosen(name), [id, 'Headset']);
    await page.connect(BUILT_IN);
    assert.deepEqual(page.chosen(name), [id, 'unknown-device']);
    await page.connect([...BUILT_IN, ...HEADSET]);
    assert.deepEqual(page.chosen(name), [id, 'Headset']);
  });
}

test('Escape gives a key its default back, unless another one has it', async (t) => {
  const page = await openSettings(t, { hotKeyIncreaseVolume: 'F9', hotKeyDecreaseVolume: 'F8', hotKeyToggleSpeaker: 'PageUp' });
  await page.click(page.field('hot-key-decrease-volume'));
  await page.press('Escape');
  await page.click(page.field('hot-key-increase-volume'));
  await page.press('Escape');
  assert.equal(page.withText('set-hotkey-error').length, 1);
  assert.deepEqual(await page.saved(), { hotKeyDecreaseVolume: 'PageDown' });
});

test('a key that another one has is refused, and an empty one never is', async (t) => {
  const page = await openSettings(t, { hotKeyToggleSpeaker: '' });
  await page.click(page.field('hot-key-increase-volume'));
  await page.press('F1');
  assert.equal(page.withText('set-hotkey-error').length, 1);
  await page.press('Backspace');
  assert.deepEqual(await page.saved(), { hotKeyIncreaseVolume: '' });
});

test('the hot key for the main window is refused when no program could type it any more, with the reason', async (t) => {
  const page = await openSettings(t, { hotKeyOpenMainWindow: '' });
  await page.click(page.field('hot-key-open-main-window'));

  for (const [key, held] of [
    ['k', {}],
    ['K', { shiftKey: true }],
    ['Home', {}],
  ]) {
    await page.press(key, held);
    assert.equal(page.withText('hot-key-modifier-required').length, 1);
  }

  await page.press('k', { ctrlKey: true });
  assert.equal(page.withText('hot-key-modifier-required').length, 0);
  assert.deepEqual(await page.saved(), { hotKeyOpenMainWindow: 'Ctrl+k' });
});

for (const [key, hotKey] of [
  ['F9', 'F9'],
  ['Escape', 'F1'],
  ['Backspace', ''],
]) {
  test(`${key} sets the hot key for the main window to ${hotKey || 'none'}`, async (t) => {
    const page = await openSettings(t, { hotKeyOpenMainWindow: 'Ctrl+k' });
    await page.click(page.field('hot-key-open-main-window'));
    await page.press(key);
    assert.equal(page.withText('hot-key-modifier-required').length, 0);
    assert.deepEqual(await page.saved(), { hotKeyOpenMainWindow: hotKey });
  });
}

for (const [name, userAgent, hotKey] of [
  ['macOS has', MAC, 'Cmd+k'],
  ['Windows does not have', WINDOWS, undefined],
]) {
  test(`${name} a hot key for the main window with Cmd`, async (t) => {
    useUserAgent(t, userAgent);
    const page = await openSettings(t, { hotKeyOpenMainWindow: '' });
    await page.click(page.field('hot-key-open-main-window'));
    await page.press('k', { metaKey: true });
    assert.equal(page.withText('hot-key-modifier-required').length, hotKey ? 0 : 1);
    assert.equal((await page.saved()).hotKeyOpenMainWindow, hotKey);
  });
}

test('any other hot key works only in the App, so a key alone is fine', async (t) => {
  const page = await openSettings(t);
  await page.click(page.field('hot-key-increase-volume'));
  await page.press('k');
  assert.deepEqual(await page.saved(), { hotKeyIncreaseVolume: 'k' });
});

for (const [name, userAgent, isShown] of [
  ['the desktop App', 'Electron', true],
  ['the web version', 'Chrome', false],
]) {
  test(`${name} ${isShown ? 'has' : 'does not have'} the hot key for the main window`, async (t) => {
    useUserAgent(t, userAgent);
    const page = await draw(t, createElement(HotKeySettingPage, { isVisible: true, systemSettings: HOT_KEYS, onSystemSettingsChange: () => {} }));
    assert.equal(!!page.field('hot-key-open-main-window'), isShown);
    assert.ok(page.field('hot-key-increase-volume'));
  });
}

for (const [held, key, name] of [
  [{ metaKey: true }, 'k', 'Cmd+k'],
  [{ ctrlKey: true, shiftKey: true }, 'K', 'Ctrl+Shift+k'],
  [{ altKey: true, metaKey: true }, ' ', 'Alt+Cmd+Space'],
  [{}, 'f5', 'F5'],
]) {
  test(`the key ${name} is saved under the name by which the App knows it`, async (t) => {
    const page = await openSettings(t);
    await page.click(page.field('hot-key-increase-volume'));
    await page.press(key, held);
    assert.deepEqual(await page.saved(), { hotKeyIncreaseVolume: name });
    const { toHotKey } = await import('@/utils/hot-key');
    assert.equal(toHotKey({ key, ctrlKey: false, shiftKey: false, altKey: false, metaKey: false, ...held }), name);
  });
}

test('with all sounds off, the state of a single one cannot be changed', async (t) => {
  const page = await openSettings(t, { disableAllSoundEffect: true });
  const states = () => page.all((node) => node.nodeName === 'TD' && textOf(node) === 'disable');
  assert.equal(states().length, SOUNDS.length);
  for (const state of states()) await page.click(state);
  await page.toggle(page.field('disable-sound-effect-all'));
  assert.equal(states().length, 0);
  assert.deepEqual(await page.saved(), { disableAllSoundEffect: false });
});

// With Option held, macOS gives the character that the key types then, and none at all for some keys. On Windows nothing may change, also not for the characters that AltGr types.
for (const [userAgent, press, name] of [
  [MAC, { key: '√', code: 'KeyV', altKey: true }, 'Alt+v'],
  [MAC, { key: 'µ', code: 'KeyM', altKey: true }, 'Alt+m'],
  [MAC, { key: '◊', code: 'KeyV', altKey: true, shiftKey: true }, 'Shift+Alt+v'],
  [MAC, { key: '¡', code: 'Digit1', altKey: true }, 'Alt+1'],
  [MAC, { key: 'Dead', code: 'KeyE', altKey: true }, 'Alt+e'],
  [MAC, { key: '\u00a0', code: 'Space', altKey: true }, 'Alt+Space'],
  [MAC, { key: '–', code: 'Minus', altKey: true }, 'Alt+Minus'],
  [MAC, { key: 'a', code: 'KeyQ', altKey: true }, 'Alt+a'],
  [MAC, { key: 'F5', code: 'F5', altKey: true }, 'Alt+F5'],
  [MAC, { key: 'ArrowUp', code: 'ArrowUp', altKey: true }, 'Alt+ArrowUp'],
  [MAC, { key: 'é', code: 'Digit2' }, 'é'],
  [WINDOWS, { key: 'v', code: 'KeyV', altKey: true }, 'Alt+v'],
  [WINDOWS, { key: 'м', code: 'KeyV', altKey: true }, 'Alt+м'],
  [WINDOWS, { key: '€', code: 'KeyE', altKey: true, ctrlKey: true }, 'Ctrl+Alt+€'],
  [WINDOWS, { key: ' ', code: 'Space', altKey: true }, 'Alt+Space'],
]) {
  test(`${userAgent === MAC ? 'macOS' : 'Windows'}: ${JSON.stringify(press)} is the hot key ${name}`, async (t) => {
    useUserAgent(t, userAgent);
    const { toHotKey } = await import('@/utils/hot-key');
    assert.equal(toHotKey({ ctrlKey: false, shiftKey: false, altKey: false, metaKey: false, ...press }), name);
  });
}

test('the privacy settings can be changed as soon as the user is there, without opening the window anew', async (t) => {
  window.ipcRenderer.getSystemSettings = () => ({});

  window.ipcRenderer.fetchUserSetting = async ({ userId }) =>
    userId === 'me' ? { ok: true, data: { userId, forbidShakeMessages: false } } : { ok: false, error: { status: 400, message: 'message:invalid-request' } };

  store.dispatch(actions.setUser(getDefaultUser()));
  const page = await draw(t, createElement(SoundPlayerProvider, null, createElement(SystemSettingPopup, { id: 'systemSetting' })));
  const isInert = () => 'inert' in page.withText('anti-spam-setting')[0].parentNode.attributes;
  assert.equal(isInert(), true);
  await act(async () => void store.dispatch(actions.setUser(getDefaultUser({ userId: 'me' }))));
  assert.equal(isInert(), false);
  await page.toggle(page.field('forbid-shake-messages'));
  await page.click('save');
  assert.deepEqual(calls.sent, [['editUserSetting', { update: { forbidShakeMessages: true } }]]);
});
