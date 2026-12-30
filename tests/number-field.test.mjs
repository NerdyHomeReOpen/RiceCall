// A field for a number leaves what is typed alone, and looks at it when it is left.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { act, createElement } from 'react';

import { calls, draw, getDefaultServer, getDefaultUser, actions, store } from './window-stubs.mjs';

const { buildPopup } = await import('@/components/views/popups/popup-registry');
const { default: SoundPlayerProvider } = await import('@/providers/SoundPlayer');
const { getDefaultChannel } = await import('@/utils/default');
const { Permission } = await import('@/types');
const { GUEST_TEXT_GAP_MAX_SECONDS, GUEST_TEXT_WAIT_MAX_SECONDS, MEMBER_TEXT_MAX_LENGTH } = await import('@/shared/limits');
const server = getDefaultServer({ serverId: 'server', properties: { ...getDefaultServer().properties, serverPermissionLevel: Permission.ServerOwner } });

const channel = getDefaultChannel({
  channelId: 'channel',
  serverId: 'server',
  name: 'Channel',
  voiceMode: 'queue',
  userLimit: 20,
  queueSeconds: 300,
  guestTextMaxLength: 100,
  guestTextWaitSeconds: 5,
  guestTextGapSeconds: 6,
});

const systemSettings = { fontSize: 12, statusAutoIdleMinutes: 10, updateCheckInterval: 300_000, updateChannel: 'latest' };
const saved = [];

Object.assign(window.ipcRenderer, {
  setFontSize: (value) => void saved.push(value),
  setStatusAutoIdleMinutes: (value) => void saved.push(value),
  setUpdateCheckInterval: (value) => void saved.push(value),
});

const WINDOWS = {
  systemSetting: { data: { userId: 'me', userSettings: { userId: 'me' }, systemSettings }, read: () => saved.at(-1) },
  channelSetting: { data: { server, channel }, read: (key) => calls.sent.find(([event]) => event === 'editChannel')?.[1].update[key] },
};

// The field, its smallest and largest number, what it has at first, and how the number is saved.
const FIELDS = [
  { type: 'systemSetting', name: 'font-size', min: 10, max: 14, first: 12 },
  { type: 'systemSetting', name: 'status-auto-idle-minutes', min: 1, max: 60, first: 10 },
  { type: 'systemSetting', name: 'update-check-interval', min: 1, max: 600, first: 5, toSaved: (minutes) => minutes * 60_000 },
  { type: 'channelSetting', name: 'user-limit', key: 'userLimit', min: 0, max: 999, first: 20 },
  { type: 'channelSetting', name: 'queue-time', key: 'queueSeconds', min: 10, max: 3600, first: 300 },
  { type: 'channelSetting', name: 'guest-text-max-length', key: 'guestTextMaxLength', min: 0, max: MEMBER_TEXT_MAX_LENGTH, first: 100 },
  { type: 'channelSetting', name: 'guest-text-wait-time', key: 'guestTextWaitSeconds', min: 0, max: GUEST_TEXT_WAIT_MAX_SECONDS, first: 5 },
  { type: 'channelSetting', name: 'guest-text-gap-time', key: 'guestTextGapSeconds', min: 0, max: GUEST_TEXT_GAP_MAX_SECONDS, first: 6 },
];

async function openField(t, { type, name, key }) {
  saved.length = 0;
  store.dispatch(actions.setUser(getDefaultUser({ userId: 'me' })));
  const page = await draw(t, createElement(SoundPlayerProvider, null, buildPopup(type, { type, data: WINDOWS[type].data }).node()));

  return {
    shown: () => Number(page.field(name).value || NaN),
    text: () => String(page.field(name).value),
    type: (value) => page.write(name, value),
    leave: () => act(async () => page.field(name).dispatch('focusout')),
    // The button to save takes the focus from the field first, as with a mouse.
    save: async () => {
      await act(async () => page.field(name).dispatch('focusout'));
      await page.click('save');
      return WINDOWS[type].read(key);
    },
  };
}

for (const field of FIELDS) {
  const { name, min, max, first, toSaved = (value) => value } = field;

  test(`${name}: a number can be typed digit by digit`, async (t) => {
    const box = await openField(t, field);
    const digits = String(max - 1);

    for (let length = 0; length <= digits.length; length++) {
      await box.type(digits.slice(0, length));
      assert.equal(box.text(), digits.slice(0, length));
    }

    assert.equal(await box.save(), toSaved(max - 1));
  });

  test(`${name}: a number that is too large or too small becomes the nearest one when the field is left`, async (t) => {
    const box = await openField(t, field);

    for (const [typed, expected] of [
      [String(max + 1), max],
      [String(min - 1), min],
    ]) {
      await box.type(typed);
      assert.equal(box.text(), typed);
      await box.leave();
      assert.equal(box.shown(), expected);
    }

    await box.type(String(max * 10));
    assert.equal(await box.save(), toSaved(max));
  });

  test(`${name}: an empty field gets back what it had`, async (t) => {
    const box = await openField(t, field);
    await box.type('');
    await box.leave();
    assert.equal(box.shown(), first);
    assert.equal(await box.save(), undefined);
  });
}

test('a number is written the usual way when the field is left', async (t) => {
  const box = await openField(t, FIELDS[0]);

  for (const [typed, expected] of [
    ['012', '12'],
    ['13.7', '13'],
  ]) {
    await box.type(typed);
    assert.equal(box.text(), typed);
    await box.leave();
    assert.equal(box.text(), expected);
  }
});
