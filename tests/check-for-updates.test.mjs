// The button to look for a new version asks the source that the window shows.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { act, createElement } from 'react';

import { draw } from './window-stubs.mjs';

const { buildPopup } = await import('@/components/views/popups/popup-registry');
const { default: SoundPlayerProvider } = await import('@/providers/SoundPlayer');

// What the main process does with the two calls: it keeps the setting, and a check reads the setting.
async function openSettings(t) {
  let source = 'latest';
  const asked = [];

  Object.assign(window.ipcRenderer, {
    setUpdateChannel: (channel) => void (source = channel),
    checkForUpdates: () => void asked.push(source),
  });

  const systemSettings = { fontSize: 12, statusAutoIdleMinutes: 10, updateCheckInterval: 300_000, updateChannel: source };
  const data = { userId: 'me', userSettings: { userId: 'me' }, systemSettings };
  const page = await draw(t, createElement(SoundPlayerProvider, null, buildPopup('systemSetting', { type: 'systemSetting', data }).node()));

  return {
    asked,
    getSource: () => source,
    click: page.click,
    choose: (channel) =>
      act(async () => {
        page.field('update-channel').value = channel;
        page.field('update-channel').dispatch('change');
      }),
  };
}

test('a check asks the chosen source, which is saved with it', async (t) => {
  const { asked, getSource, click, choose } = await openSettings(t);
  await click('check-for-updates');
  await choose('dev');
  assert.equal(getSource(), 'latest');
  await click('check-for-updates');
  assert.deepEqual([asked, getSource()], [['latest', 'dev'], 'dev']);
});

test('a source that is changed back after a check is saved with the window', async (t) => {
  const { getSource, click, choose } = await openSettings(t);
  await choose('dev');
  await click('check-for-updates');
  await choose('latest');
  await click('save');
  assert.equal(getSource(), 'latest');
});

test('without a check, the source changes only when the window is saved', async (t) => {
  const { getSource, click, choose } = await openSettings(t);
  await choose('dev');
  await click('cancel');
  assert.equal(getSource(), 'latest');
  await click('save');
  assert.equal(getSource(), 'dev');
});

// Turning the checks on begins with one at once, which has to ask the new source.
test('the source and the time between the checks are saved before the checks are turned on', async (t) => {
  const { systemSettings } = await import('@/main/system-settings');
  const saved = [];
  const names = ['setUpdateChannel', 'setUpdateCheckInterval', 'setIsAutoCheckForUpdatesEnabled'];
  for (const name of names) window.ipcRenderer[name] = () => void saved.push(name);
  t.after(() => names.forEach((name) => delete window.ipcRenderer[name]));
  systemSettings.set({ isAutoCheckForUpdatesEnabled: true, updateCheckInterval: 60_000, updateChannel: 'dev' });
  assert.deepEqual(saved.toSorted(), names.toSorted());
  assert.equal(saved.at(-1), 'setIsAutoCheckForUpdatesEnabled');
});
