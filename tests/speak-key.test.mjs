// The microphone is open only while the speak key is held and the user has the mic.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { act, createElement } from 'react';

import { mount, openApp } from './web-rtc-stubs.mjs';

const { default: ActionScannerProvider } = await import('@/providers/ActionScanner');
const { default: LoadingProvider } = await import('@/providers/Loading');
const { default: SoundPlayerProvider } = await import('@/providers/SoundPlayer');
const { default: WebRTCProvider, useWebRTC } = await import('@/providers/WebRTC');
const { setWebRTC, store } = await import('@/store');
const CODES = { Control: 'ControlLeft', Shift: 'ShiftLeft', Alt: 'AltLeft', Meta: 'MetaLeft' };
const codeOf = (key) => CODES[key] ?? (/^[a-z]$/i.test(key) ? `Key${key.toUpperCase()}` : key);

// The App with real key events and a microphone whose tracks can be looked at.
async function openWithKey(t, speakingKey) {
  const listeners = new Map();
  const tracks = [];
  const held = new Set();
  let webRTC;
  const { addEventListener, removeEventListener } = window;
  const listen = (type, listener) => listeners.set(type, (listeners.get(type) ?? new Set()).add(listener));
  Object.assign(window, { addEventListener: listen, removeEventListener: (type, listener) => listeners.get(type)?.delete(listener) });
  Object.assign(document, { addEventListener: listen, hidden: false });

  t.mock.method(navigator.mediaDevices, 'getUserMedia', async () => {
    const track = { enabled: true, stop: () => void (track.enabled = false) };
    tracks.push(track);
    return { getTracks: () => [track], getAudioTracks: () => [track] };
  });

  const { getSystemSettings } = window.ipcRenderer;
  Object.assign(window.ipcRenderer, { getDefaultSpeakingKey: () => speakingKey, getSpeakingMode: () => 'key' });
  store.dispatch(setWebRTC({ isMicTaken: false, isSpeakKeyPressed: false, speakingMode: 'key' }));

  const Screen = () => {
    webRTC = useWebRTC();
    return null;
  };

  await mount(
    t,
    [SoundPlayerProvider, LoadingProvider, WebRTCProvider, ActionScannerProvider, Screen].reduceRight((children, component) => createElement(component, null, children), null),
  );

  t.after(() => {
    Object.assign(window, { addEventListener, removeEventListener });
    Object.assign(window.ipcRenderer, { getDefaultSpeakingKey: undefined, getSpeakingMode: undefined, getSystemSettings });
  });

  const fire = (type, event = {}) => act(async () => listeners.get(type)?.forEach((listener) => listener(event)));

  // The element that has the cursor, which the browser gives with every key.
  let target = null;

  const press = (type, key) => {
    if (type === 'keydown') held.add(key);
    else held.delete(key);

    const shown = held.has('Shift') && key.length === 1 ? key.toUpperCase() : key;
    return fire(type, { target, key: shown, code: codeOf(key), repeat: false, ctrlKey: held.has('Control'), shiftKey: held.has('Shift'), altKey: held.has('Alt'), metaKey: held.has('Meta') });
  };

  return {
    fire,
    putCursorIn: (element) => void (target = element),
    down: (key) => press('keydown', key),
    up: (key) => press('keyup', key),
    takeMic: () => act(async () => globalThis.transportActions.startSpeaking()),
    loseMic: () => act(async () => webRTC.releaseMic()),
    changeMode: (mode) => act(async () => window.ipcRenderer.tellMode(mode)),
    isOpen: () => tracks.at(-1)?.enabled === true,
    isPressed: () => store.getState().webrtc.isSpeakKeyPressed,
  };
}

test('the microphone is open while the key is held', async (t) => {
  const app = await openWithKey(t, 'v');
  await app.takeMic();
  assert.equal(app.isOpen(), false);
  await app.down('v');
  assert.equal(app.isOpen(), true);
  await app.up('v');
  assert.deepEqual([app.isOpen(), app.isPressed()], [false, false]);
});

for (const [name, keys, released] of [
  ['the modifier first', ['Control', 'b'], ['Control', 'b']],
  ['the letter first', ['Control', 'b'], ['b', 'Control']],
]) {
  test(`a combination ends when ${name} is released`, async (t) => {
    const app = await openWithKey(t, 'Ctrl+b');
    await app.takeMic();
    for (const key of keys) await app.down(key);
    assert.equal(app.isOpen(), true);
    await app.up(released[0]);
    assert.deepEqual([app.isOpen(), app.isPressed()], [false, false]);
    await app.up(released[1]);
    assert.equal(app.isOpen(), false);
  });
}

for (const modifier of ['Shift', 'Control', 'Alt', 'Meta']) {
  test(`a single key ends when it is released with ${modifier} held as well`, async (t) => {
    const app = await openWithKey(t, 'v');
    await app.takeMic();
    await app.down('v');
    await app.down(modifier);
    await app.up('v');
    assert.deepEqual([app.isOpen(), app.isPressed()], [false, false]);
  });
}

test('another key that is pressed and released does not end it', async (t) => {
  const app = await openWithKey(t, 'v');
  await app.takeMic();
  await app.down('v');
  await app.down('x');
  await app.up('x');
  await app.down('Shift');
  await app.up('Shift');
  assert.equal(app.isOpen(), true);
});

// macOS does not report the release of another key while Command is held.
test('the release of Command ends it', async (t) => {
  const app = await openWithKey(t, 'v');
  await app.takeMic();
  await app.down('v');
  await app.down('Meta');
  await app.up('Meta');
  assert.equal(app.isOpen(), false);
});

test('a mic that is taken away while the key is held is closed the next time', async (t) => {
  const app = await openWithKey(t, 'v');
  await app.takeMic();
  await app.down('v');
  await app.loseMic();
  assert.equal(app.isPressed(), false);
  await app.takeMic();
  assert.equal(app.isOpen(), false);
  await app.up('v');
  await app.down('v');
  assert.equal(app.isOpen(), true);
});

test('leaving the window closes the microphone', async (t) => {
  const app = await openWithKey(t, 'v');
  await app.takeMic();
  await app.down('v');
  await app.fire('blur');
  assert.deepEqual([app.isOpen(), app.isPressed()], [false, false]);
});

const element = (nodeName, more = {}) => ({ nodeName, isContentEditable: false, ...more });

const TEXT_FIELDS = {
  'a field': element('INPUT', { type: 'text' }),
  'a search': element('INPUT', { type: 'search' }),
  'a password': element('INPUT', { type: 'password' }),
  'a number': element('INPUT', { type: 'number' }),
  'a text area': element('TEXTAREA'),
  'the box for messages': element('P', { isContentEditable: true }),
};

for (const [name, field] of Object.entries(TEXT_FIELDS)) {
  test(`typing in ${name} does not open the microphone`, async (t) => {
    for (const key of ['v', '5']) {
      const app = await openWithKey(t, key);
      await app.takeMic();
      app.putCursorIn(field);
      await app.down(key);
      assert.equal(app.isOpen(), false, key);
      await app.up(key);
    }
  });
}

for (const [name, other] of Object.entries({
  'a check box': element('INPUT', { type: 'checkbox' }),
  'a slider': element('INPUT', { type: 'range' }),
  'a button': element('BUTTON'),
  'nothing': element('BODY'),
})) {
  test(`with the cursor on ${name} the key speaks`, async (t) => {
    const app = await openWithKey(t, 'v');
    await app.takeMic();
    app.putCursorIn(other);
    await app.down('v');
    assert.equal(app.isOpen(), true);
  });
}

for (const [speakingKey, keys] of [
  ['F5', ['F5']],
  ['Ctrl+b', ['Control', 'b']],
  ['Alt+v', ['Alt', 'v']],
]) {
  test(`${speakingKey} speaks while the user types as well`, async (t) => {
    const app = await openWithKey(t, speakingKey);
    await app.takeMic();
    app.putCursorIn(TEXT_FIELDS['a text area']);
    for (const key of keys) await app.down(key);
    assert.equal(app.isOpen(), true);
  });
}

test('a key that is held when the cursor goes into a field still ends with its release', async (t) => {
  const app = await openWithKey(t, 'v');
  await app.takeMic();
  await app.down('v');
  app.putCursorIn(TEXT_FIELDS['a text area']);
  assert.equal(app.isOpen(), true);
  await app.up('v');
  assert.deepEqual([app.isOpen(), app.isPressed()], [false, false]);
});

// With Shift a letter is a capital one and a digit is a sign, so that is typing too.
for (const [speakingKey, key] of [
  ['Shift+m', 'm'],
  ['Shift+5', '5'],
]) {
  test(`${speakingKey} speaks outside of a field and is left to one that the user types in`, async (t) => {
    for (const [field, isSpeaking] of [
      [element('BODY'), true],
      [TEXT_FIELDS['a text area'], false],
    ]) {
      const app = await openWithKey(t, speakingKey);
      await app.takeMic();
      app.putCursorIn(field);
      for (const held of ['Shift', key]) await app.down(held);
      assert.equal(app.isOpen(), isSpeaking);
    }
  });
}
