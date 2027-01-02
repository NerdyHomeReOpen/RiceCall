// The system settings can be opened before the App has read its user.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { act, createElement } from 'react';

import { actions, calls, draw, getDefaultUser, store } from './window-stubs.mjs';

const { default: SystemSettingPopup } = await import('@/components/views/popups/system-setting');
const { default: SoundPlayerProvider } = await import('@/providers/SoundPlayer');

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
