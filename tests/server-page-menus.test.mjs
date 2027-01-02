// The two menus at the bottom of a channel, and the way to one's own place in the list of channels.
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { test } from 'node:test';
import { act, createElement } from 'react';

import { document } from './dom-stubs.mjs';
import { actions, draw, getDefaultServer, getDefaultUser, store, tell } from './window-stubs.mjs';

const WEB_RTC = 'const noop = () => {}; const context = new Proxy({}, { get: () => noop }); export const useWebRTC = () => context;';

registerHooks({
  resolve: (specifier, context, nextResolve) => (specifier === '@/providers/WebRTC' ? { url: 'provider:web-rtc', format: 'module', shortCircuit: true } : nextResolve(specifier, context)),
  load: (url, context, nextLoad) => (url === 'provider:web-rtc' ? { format: 'module', source: WEB_RTC, shortCircuit: true } : nextLoad(url, context)),
});

const { default: VoiceModeButton } = await import('@/components/views/pages/server/VoiceModeButton');
const { default: MicVolumeSlider } = await import('@/components/views/pages/server/MicVolumeSlider');
const { default: CategoryTab } = await import('@/components/views/pages/server/CategoryTab');
const { default: LocateMeProvider, useLocateMeContext } = await import('@/providers/LocateMe');
const { getDefaultChannel } = await import('@/utils/default');

let listeners = [];

window.addEventListener = (type, listener, options) => void listeners.push({ type, listener, isCapture: options === true || !!options?.capture });
window.removeEventListener = (type, listener) => void (listeners = listeners.filter((entry) => entry.type !== type || entry.listener !== listener));

// Whether the page behind a menu hears the key too.
async function pressEscape() {
  let isStopped = false;
  const event = { key: 'Escape', isComposing: false, preventDefault: () => {}, stopPropagation: () => void (isStopped = true) };
  await act(async () => listeners.filter(({ type, isCapture }) => type === 'keydown' && isCapture).forEach(({ listener }) => listener(event)));
  return !isStopped;
}

store.dispatch(actions.setUser(getDefaultUser({ userId: 'me' })));
store.dispatch(actions.setCurrentServer(getDefaultServer({ serverId: 'server' })));
store.dispatch(actions.setCurrentChannel(getDefaultChannel({ channelId: 'child', voiceMode: 'free' })));

for (const [name, component, openMenu, menuClass] of [
  ['the voice mode', VoiceModeButton, (page) => page.withText('free-speech')[0], 'voice-mode-menu'],
  [
    'the microphone',
    MicVolumeSlider,
    (page) => page.all((node) => node.attributes.class?.includes('cursor-pointer') && !node.attributes.class.includes('peer') && !node.attributes.class.includes('volume')).at(-1),
    'mic-mode-menu',
  ],
]) {
  test(`${name}: the Escape key closes the menu and nothing else`, async (t) => {
    const page = await draw(t, createElement(component));
    const isOpen = () => page.all((node) => node.attributes.class?.split(' ').includes(menuClass)).length > 0;
    assert.equal(await pressEscape(), true);
    await page.click(openMenu(page));
    assert.equal(isOpen(), true);
    assert.equal(await pressEscape(), false);
    assert.equal(isOpen(), false);
    assert.equal(await pressEscape(), true);
  });

  test(`${name}: a press beside the menu closes it, one inside does not`, async (t) => {
    const page = await draw(t, createElement(component));
    const menu = () => page.all((node) => node.attributes.class?.split(' ').includes(menuClass))[0];
    const press = (target) => act(async () => document.listeners.filter(({ type }) => type === 'pointerdown').forEach(({ listener }) => listener({ target })));
    await page.click(openMenu(page));
    await press(menu());
    assert.equal(!!menu(), true);
    await press(document.body);
    assert.equal(!!menu(), false);
  });
}

test('the menu of the microphone asks for the speaking key once, however loud the user is, and follows a new one', async (t) => {
  let asked = 0;
  window.ipcRenderer.getDefaultSpeakingKey = () => (asked++, 'v');
  t.after(() => delete window.ipcRenderer.getDefaultSpeakingKey);
  store.dispatch(actions.setWebRTC({ speakingMode: 'key' }));
  const page = await draw(t, createElement(MicVolumeSlider));
  await page.click(page.all((node) => node.attributes.class?.includes('cursor-pointer') && !node.attributes.class.includes('peer') && !node.attributes.class.includes('volume')).at(-1));
  const before = asked;
  for (let volumePercent = 1; volumePercent <= 20; volumePercent++) await act(async () => void store.dispatch(actions.setWebRTC({ volumePercent })));
  assert.equal(asked, before);
  assert.equal(page.field('speaking-key').value, 'v');
  await tell('default-speaking-key', 'F5');
  assert.equal(page.field('speaking-key').value, 'F5');
});

for (const [name, channelId, isOpened] of [
  ['in the category itself', 'category', true],
  ['in a channel of it', 'child', true],
  ['somewhere else', 'elsewhere', false],
]) {
  test(`going to one's own place opens a closed category for a user ${name}: ${isOpened}`, async (t) => {
    const category = getDefaultChannel({ channelId: 'category', type: 'category', name: 'Category' });
    const child = getDefaultChannel({ channelId: 'child', categoryId: 'category', name: 'Child' });
    const other = getDefaultChannel({ channelId: 'elsewhere', name: 'Elsewhere' });
    store.dispatch(actions.setChannels([category, child, other]));
    store.dispatch(actions.setCurrentChannel([category, child, other].find((channel) => channel.channelId === channelId)));
    store.dispatch(actions.setOnlineMembers([]));
    let locateMe;

    const Go = () => {
      ({ locateMe } = useLocateMeContext());
      return null;
    };

    const page = await draw(t, createElement(LocateMeProvider, null, createElement(CategoryTab, { category, initialViewMode: 'users' }), createElement(Go)));
    const isExpanded = () => page.all((node) => node.style?.display === 'none').length === 0;
    await page.click(page.all((node) => node.attributes.class?.includes('channelIcon.png'))[0]);
    assert.equal(isExpanded(), false);
    await act(async () => locateMe());
    assert.equal(isExpanded(), isOpened);
  });
}
