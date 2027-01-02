// Which keys the App may take from every other program, and what Electron calls them.
import assert from 'node:assert/strict';
import { test } from 'node:test';

const { isGlobalHotKey, toAccelerator } = await import('@/utils/hot-key');

const ACCELERATORS = {
  'F1': 'F1',
  'Shift+F12': 'Shift+F12',
  'Ctrl+Shift+k': 'Ctrl+Shift+k',
  'Ctrl+PageUp': 'Ctrl+PageUp',
  'Alt+PageDown': 'Alt+PageDown',
  'Ctrl+ArrowUp': 'Ctrl+Up',
  'Ctrl+ArrowDown': 'Ctrl+Down',
  'Ctrl+ArrowLeft': 'Ctrl+Left',
  'Ctrl+ArrowRight': 'Ctrl+Right',
  'Ctrl++': 'Ctrl+Plus',
  'Ctrl+Shift++': 'Ctrl+Shift+Plus',
  'Alt+Minus': 'Alt+-',
  'Alt+BracketLeft': 'Alt+[',
};

function runOn(t, platform) {
  const before = Object.getOwnPropertyDescriptor(process, 'platform');
  Object.defineProperty(process, 'platform', { value: platform, configurable: true });
  t.after(() => Object.defineProperty(process, 'platform', before));
}

test('Electron gets its own name for every key', () => {
  for (const [hotKey, accelerator] of Object.entries(ACCELERATORS)) {
    assert.equal(toAccelerator(hotKey), accelerator);
    assert.equal(isGlobalHotKey(hotKey), true, hotKey);
  }
});

test('a key that other programs need on its own is not taken from them', () => {
  for (const hotKey of ['', 'v', 'Shift+v', '+', 'Shift++', 'Space', 'Enter', 'PageUp', 'Shift+ArrowUp']) assert.equal(isGlobalHotKey(hotKey), false, hotKey);
});

// Elsewhere Electron would take the key without the Windows key.
for (const [platform, isAllowed] of [
  ['darwin', true],
  ['win32', false],
  ['linux', false],
]) {
  test(`${platform}: a key with Cmd ${isAllowed ? 'is a hot key' : 'counts as not set'}`, (t) => {
    runOn(t, platform);
    for (const hotKey of ['Cmd+k', 'Alt+Cmd+Space']) assert.equal(isGlobalHotKey(hotKey), isAllowed, hotKey);
  });
}
