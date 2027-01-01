// The web version cannot hear a key while another program has the focus, so it has no hot key for the main window.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { toStorageKey } from '@/main/web-store';

import { openTab } from './web-page-stubs.mjs';

test('a hot key for the main window that the web version saved earlier counts as not set, so that another one can have the key', async (t) => {
  const tab = openTab(t);
  localStorage.setItem(toStorageKey('hotKeyOpenMainWindow'), '"F1"');
  const { main } = await tab.load('/auth');
  assert.equal(main.getSystemSettings().hotKeyOpenMainWindow, '');
  assert.equal(main.getHotKeyOpenMainWindow(), '');
});
