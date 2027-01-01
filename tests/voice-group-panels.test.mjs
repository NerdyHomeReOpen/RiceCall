import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { test } from 'node:test';
import { act, createElement } from 'react';

import { actions, calls, draw, getDefaultServer, getDefaultUser, store, tell, textOf } from './window-stubs.mjs';

// The real ones take the microphone, and scroll a real list.
const PROVIDERS = {
  '@/providers/WebRTC': 'export const useWebRTC = () => ({ changeVoiceThreshold() {} });',
  '@/providers/LocateMe': 'const noop = () => {}; const context = new Proxy({}, { get: () => noop }); export const useLocateMeContext = () => context;',
};

registerHooks({
  resolve: (specifier, context, nextResolve) => (PROVIDERS[specifier] ? { url: `provider:${specifier}`, format: 'module', shortCircuit: true } : nextResolve(specifier, context)),
  load: (url, context, nextLoad) => (url.startsWith('provider:') ? { format: 'module', source: PROVIDERS[url.slice('provider:'.length)], shortCircuit: true } : nextLoad(url, context)),
});

const { default: VoiceModeMenu } = await import('@/components/views/pages/server/VoiceModeMenu');
const { default: MicModeMenu } = await import('@/components/views/pages/server/MicModeMenu');
const { default: ServerPageSidebar } = await import('@/components/views/pages/server/ServerPageSidebar');
const { default: SoundPlayerProvider } = await import('@/providers/SoundPlayer');
const { default: InAppPopupProvider } = await import('@/providers/InAppPopup');
const { eventEmitter } = await import('@/main/event');
const { buildPopup } = await import('@/components/views/popups/popup-registry');
const { getDefaultChannel } = await import('@/utils/default');
const change = (action) => act(async () => void store.dispatch(action));
const isDisabled = (node) => node.disabled === true || 'disabled' in node.attributes;

store.dispatch(actions.setUser(getDefaultUser({ userId: 'me' })));
store.dispatch(actions.setCurrentServer(getDefaultServer({ serverId: 'server' })));

async function openVoiceModeMenu(t, channel = {}, queueMembers = []) {
  store.dispatch(actions.setCurrentChannel(getDefaultChannel({ channelId: 'channel', voiceMode: 'free', forbidQueue: false, ...channel })));
  store.dispatch(actions.setQueueMembers(queueMembers));
  const menu = await draw(t, createElement(VoiceModeMenu));
  const row = (label) => menu.all((node) => node.nodeName === 'LABEL' && textOf(node) === label)[0];
  const button = (label) => menu.all((node) => node.nodeName === 'BUTTON' && textOf(node) === label)[0];

  return {
    ...menu,
    button,
    choose: (label) => menu.toggle(row(label).find((node) => node.nodeName === 'INPUT')),
    isSwitching: () => menu.all((node) => node.attributes['aria-busy'] === 'true').length > 0,
  };
}

for (const [label, voiceMode, before] of [
  ['free-speech', 'free', 'queue'],
  ['admin-speech', 'admin', 'free'],
  ['queue-speech', 'queue', 'free'],
]) {
  test(`choosing ${label} asks for that mode and waits until the channel has it`, async (t) => {
    // Main Service sends the change first, and answers after it.
    calls.results.editChannel = new Promise(() => {});

    t.after(() => delete calls.results.editChannel);
    const menu = await openVoiceModeMenu(t, { voiceMode: before });
    assert.equal(menu.isSwitching(), false);
    await menu.choose(label);
    assert.deepEqual(calls.sent, [['editChannel', { serverId: 'server', channelId: 'channel', update: { voiceMode } }]]);
    assert.equal(menu.isSwitching(), true);
    await change(actions.updateCurrentChannel([{ channelId: 'channel', update: { voiceMode } }]));
    assert.equal(menu.isSwitching(), false);
  });
}

test('a mode that is refused or not answered ends the wait, and so does another channel', async (t) => {
  t.after(() => delete calls.results.editChannel);
  const menu = await openVoiceModeMenu(t);

  for (const status of [403, 0]) {
    const answer = Promise.withResolvers();
    calls.results.editChannel = answer.promise;
    await menu.choose('queue-speech');
    assert.equal(menu.isSwitching(), true);
    await act(async () => answer.resolve({ ok: false, error: { status, message: 'message:permission-denied' } }));
    assert.equal(menu.isSwitching(), false);
  }

  calls.results.editChannel = new Promise(() => {});
  await menu.choose('queue-speech');
  assert.equal(menu.isSwitching(), true);
  await change(actions.setCurrentChannel(getDefaultChannel({ channelId: 'another', voiceMode: 'free' })));
  assert.equal(menu.isSwitching(), false);
});

test('a mode that somebody else changes afterwards does not wait again', async (t) => {
  const menu = await openVoiceModeMenu(t);
  await menu.choose('queue-speech');
  await change(actions.updateCurrentChannel([{ channelId: 'channel', update: { voiceMode: 'queue' } }]));
  await change(actions.updateCurrentChannel([{ channelId: 'channel', update: { voiceMode: 'admin' } }]));
  assert.equal(menu.isSwitching(), false);
});

test('the buttons for the queue can only be used in queue mode', async (t) => {
  const menu = await openVoiceModeMenu(t);
  const buttons = () => ['forbid-queue', 'control-queue'].map((label) => isDisabled(menu.button(label)));
  assert.deepEqual(buttons(), [true, true]);
  await change(actions.updateCurrentChannel([{ channelId: 'channel', update: { voiceMode: 'admin' } }]));
  assert.deepEqual(buttons(), [true, true]);
  await change(actions.updateCurrentChannel([{ channelId: 'channel', update: { voiceMode: 'queue' } }]));
  assert.deepEqual(buttons(), [false, false]);
});

test('each button for the queue switches one thing and shows whether it is on', async (t) => {
  const menu = await openVoiceModeMenu(t, { voiceMode: 'queue' }, [{ userId: 'speaker', position: 0, leftTime: 0, isQueueControlled: false }]);
  const isOn = () => ['forbid-queue', 'control-queue'].map((label) => menu.button(label).attributes['aria-pressed']);
  assert.deepEqual(isOn(), ['false', 'false']);
  await menu.click(menu.button('forbid-queue'));
  await menu.click(menu.button('control-queue'));

  assert.deepEqual(calls.sent, [
    ['editChannel', { serverId: 'server', channelId: 'channel', update: { forbidQueue: true } }],
    ['controlQueue', { serverId: 'server', channelId: 'channel' }],
  ]);

  await change(actions.updateCurrentChannel([{ channelId: 'channel', update: { forbidQueue: true } }]));
  await change(actions.setQueueMembers([{ userId: 'speaker', position: 0, leftTime: 0, isQueueControlled: true }]));
  assert.deepEqual(isOn(), ['true', 'true']);
  await menu.click(menu.button('forbid-queue'));
  assert.deepEqual(calls.sent.at(-1), ['editChannel', { serverId: 'server', channelId: 'channel', update: { forbidQueue: false } }]);
});

test('the advanced settings open at the voice page and close the panel', async (t) => {
  let closed = 0;
  const menu = await draw(t, createElement(MicModeMenu, { onClose: () => closed++ }));
  await menu.click('mic-mode-default');
  assert.deepEqual([calls.opened, calls.openedWith], [['systemSetting'], [{ userId: 'me', page: 'voice' }]]);
  assert.equal(closed, 1);
});

test('the parts of the microphone panel without a function cannot be used', async (t) => {
  const menu = await draw(t, createElement(MicModeMenu, { onClose: () => {} }));
  const [reverb] = menu.all((node) => node.nodeName === 'LABEL' && textOf(node) === 'mix-effect-label');
  const [voiceTest] = menu.all((node) => node.nodeName === 'BUTTON' && textOf(node) === 'voice-test');
  assert.ok(isDisabled(reverb.find((node) => node.nodeName === 'INPUT')));
  assert.ok(isDisabled(voiceTest));
});

test('the reverb has no slider while it cannot be turned on', async (t) => {
  const menu = await draw(t, createElement(MicModeMenu, { onClose: () => {} }));
  const names = menu.all((node) => node.nodeName === 'INPUT').map((node) => node.attributes.name ?? node.name);
  assert.deepEqual(names, ['speaking-mode', 'speaking-key', 'speaking-mode', 'mix-effect-enabled']);
});

for (const [data, page] of [
  [{}, 'basic-setting'],
  [{ page: 'voice' }, 'voice-setting'],
]) {
  test(`the system settings open at the page that was asked for: ${page}`, async (t) => {
    const settings = buildPopup('systemSetting', { type: 'systemSetting', data: { userSettings: {}, systemSettings: {}, ...data } }).node();
    const window = await draw(t, createElement(SoundPlayerProvider, null, settings));
    const selected = window.all((node) => node.attributes.class?.split(' ').includes('setting-tab') && node.attributes.class.includes('selected'));
    assert.deepEqual(selected.map(textOf), [page]);
  });
}

test('the list of the current channel says how many users are in it', async (t) => {
  const member = (userId, currentChannelId) => ({ ...getDefaultUser({ userId, name: userId, currentChannelId }), properties: { serverId: 'server', permissionLevel: 2, effectivePermissionLevel: 2 } });
  store.dispatch(actions.setCurrentChannel(getDefaultChannel({ channelId: 'channel', name: 'Room' })));
  store.dispatch(actions.setOnlineMembers([member('me', 'channel'), member('ann', 'channel'), member('bob', 'another')]));
  const sidebar = await draw(t, createElement(ServerPageSidebar));
  const count = (text) => sidebar.withText(text).length;
  assert.deepEqual([count('all-channel'), count('users (2)')], [2, 0]);
  await sidebar.click('current-channel');
  assert.deepEqual([count('current-channel'), count('users (2)')], [1, 1]);
});

test('a broadcast can only be a text', async (t) => {
  const popup = await draw(t, buildPopup('serverBroadcast', { type: 'serverBroadcast', data: { serverId: 'server', channelId: 'channel' } }).node());
  const types = popup.all((node) => node.name === 'sendType');
  assert.deepEqual(types.map(isDisabled), [false, true]);
  assert.equal(popup.withText('voice-broadcast').length, 1);
});

test('the web version opens the settings anew when they are open already', async (t) => {
  const page = await draw(t, createElement(SoundPlayerProvider, null, createElement(InAppPopupProvider)));
  const open = (data) => act(async () => void eventEmitter.emit('open-popup', 'systemSetting', 'systemSetting', { userSettings: {}, systemSettings: {}, ...data }));
  const selected = () => page.all((node) => node.attributes.class?.startsWith('setting-tab ') && node.attributes.class.includes('selected')).map(textOf);
  await open({});
  assert.deepEqual(selected(), ['basic-setting']);
  await open({ page: 'voice' });
  assert.deepEqual(selected(), ['voice-setting']);
});
