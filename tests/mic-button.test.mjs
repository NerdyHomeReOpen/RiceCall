// The large text on the button to take the mic stays on one line: it gets smaller where it does not fit, as far as 14px.
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { test } from 'node:test';
import { act, createElement } from 'react';

import { document } from './dom-stubs.mjs';
import { actions, draw, getDefaultServer, getDefaultUser, store } from './window-stubs.mjs';

const WEB_RTC = 'const noop = async () => {}; const context = new Proxy({}, { get: () => noop }); export const useWebRTC = () => context;';

registerHooks({
  resolve: (specifier, context, nextResolve) => (specifier === '@/providers/WebRTC' ? { url: 'mic-stub:web-rtc', format: 'module', shortCircuit: true } : nextResolve(specifier, context)),
  load: (url, context, nextLoad) => (url === 'mic-stub:web-rtc' ? { format: 'module', source: WEB_RTC, shortCircuit: true } : nextLoad(url, context)),
});

const observers = new Set();

globalThis.ResizeObserver = class {
  constructor(callback) {
    this.callback = callback;
  }

  observe = () => void observers.add(this);
  disconnect = () => void observers.delete(this);
};

const { default: i18next } = await import('i18next');
const { initReactI18next } = await import('react-i18next');
const { default: MicButton } = await import('@/components/views/pages/server/MicButton');
const { getDefaultChannel } = await import('@/utils/default');

// The room for the text between the icon and the arrow. A letter is as wide as half of its size.
let room = 0;

const textOf = (node) => node.childNodes.map(textOf).join('') || node.nodeValue || node.textContent || '';
const isText = (node) => node.attributes.class?.includes('w-max');
const { createElement: createNode } = document;

document.createElement = (name) =>
  Object.assign(createNode(name), {
    getBoundingClientRect() {
      return { left: 0, top: 0, right: 0, bottom: 0, width: isText(this) ? textOf(this).length * 0.5 * parseFloat(this.style.fontSize) : room };
    },
  });

const TEXTS = { short: 'Take mic', middle: 'Tomar micrófono', long: 'Возьмите микрофон', longest: 'Text that never fits in it' };

await i18next
  .use(initReactI18next)
  .init({ lng: 'short', resources: Object.fromEntries(Object.entries(TEXTS).map(([lng, text]) => [lng, { translation: { 'take-mic': text, 'mic-taken': 'Mic taken' } }])) });

async function openButton(t, width, language = 'short') {
  room = width;
  store.dispatch(actions.setUser(getDefaultUser({ userId: 'me' })));
  store.dispatch(actions.setCurrentServer(getDefaultServer({ serverId: 'server' })));
  store.dispatch(actions.setCurrentChannel(getDefaultChannel({ channelId: 'channel' })));
  store.dispatch(actions.setQueueMembers([]));
  await i18next.changeLanguage(language);
  const page = await draw(t, createElement(MicButton));

  return {
    text: () => page.text(),
    size: () => page.all(isText)[0].style.fontSize,
    speak: (next) => act(async () => void (await i18next.changeLanguage(next))),
    resize: (next) =>
      act(async () => {
        room = next;
        [...observers].forEach((observer) => observer.callback([], observer));
      }),
  };
}

test('a text that fits keeps its size, any other gets as small as it has to, but not below 14px', async (t) => {
  for (const [language, width, size] of [
    ['short', 125, '18px'],
    ['middle', 125, '16px'],
    ['middle', 135, '18px'],
    ['long', 125, '14px'],
    ['longest', 125, '14px'],
  ]) {
    assert.equal((await openButton(t, width, language)).size(), size, `${language} in ${width}`);
  }
});

test('the size follows the language and the width of the window', async (t) => {
  const button = await openButton(t, 125);
  await button.speak('middle');
  assert.equal(button.size(), '16px');
  await button.resize(110);
  assert.equal(button.size(), '14px');
  await button.resize(150);
  assert.equal(button.size(), '18px');
  await button.speak('short');
  await button.resize(80);
  assert.equal(button.size(), '18px');
});

test('the text for somebody on the mic has its own size', async (t) => {
  const button = await openButton(t, 125, 'middle');
  const { userId } = getDefaultUser({ userId: 'me' });
  await act(async () => store.dispatch(actions.setQueueMembers([{ ...getDefaultUser({ userId }), position: 0, leftTime: 60, isQueueControlled: false, properties: {} }])));
  assert.equal(button.size(), '14px');
  await act(async () => store.dispatch(actions.setQueueMembers([])));
  assert.equal(button.size(), '16px');
});

test('without a microphone the button does not say that the user is speaking', async (t) => {
  t.after(() => store.dispatch(actions.setWebRTC({ isMicAvailable: true, isMixModeActive: false })));
  const button = await openButton(t, 125);
  await act(async () => void store.dispatch(actions.setQueueMembers([{ userId: 'me', position: 0 }])));
  assert.doesNotMatch(button.text(), /mic-unavailable/);
  await act(async () => void store.dispatch(actions.setWebRTC({ isMicAvailable: false })));
  assert.match(button.text(), /mic-unavailable/);
  await act(async () => void store.dispatch(actions.setWebRTC({ isMixModeActive: true })));
  assert.match(button.text(), /speaking-with-mix|press-key-to-speak/);
});
