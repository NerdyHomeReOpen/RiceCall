// What holds for every window about a record, in the desktop App and in the web version. `open` draws a window as that version does it.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { act } from 'react';

import { Node } from './dom-stubs.mjs';
import { FAILURES, HELD, LOADED_POPUPS, user } from './loaded-popup-cases.mjs';

const { setChannels, setCurrentServer, setFriendGroups, setFriends, setUser, store } = await import('@/store');
const { getDefaultServer, getDefaultUser } = await import('@/utils/default');
const NOTHING = { user: getDefaultUser({ userId: '' }), friends: [], friendGroups: [], currentServer: getDefaultServer(), channels: [] };

// The user comes first, as StoreSyncer does it.
export function fillStore({ user, friends, friendGroups, currentServer, channels }) {
  store.dispatch(setUser(user));
  store.dispatch(setFriends(friends));
  store.dispatch(setFriendGroups(friendGroups));
  store.dispatch(setCurrentServer(currentServer));
  store.dispatch(setChannels(channels));
}

// Somebody who is in no group and has no friends.
export const OUTSIDE = { ...NOTHING, user: user('me') };

const elementsOf = (root) => {
  const found = [];
  root.find((node) => void (node.nodeType === 1 && found.push(node)));
  return found;
};

const isIn = (node, root) => node === root || (!!node.parentNode && isIn(node.parentNode, root));
const isWithin = (node, matches) => !!node && (matches(node) || isWithin(node.parentNode, matches));
const classOf = (node) => node.attributes?.class ?? '';

// The editor of an announcement takes what it starts with, so its page is made anew. An empty choice is there only until the real one is.
const isReplaced = (node) => isWithin(node, (parent) => classOf(parent).startsWith('setting-page pt-[7px]')) || (node.nodeName === 'OPTION' && 'hidden' in node.attributes);

// A click can also lead out of the App or fill the clipboard.
window.open = () => {};

globalThis.navigator.clipboard ??= { writeText: async () => {} };
Node.prototype.click ??= () => {};

const CLOSING = /^(cancel|close)$/;
const isClosing = (node) => CLOSING.test(node.ownText ?? '') || /Button_Close|btn-close|btn-min|Button_Min/.test(classOf(node));
const textOf = (node) => node.childNodes.map(textOf).join('') || node.nodeValue || node.textContent || '';

async function pressEverything(root) {
  for (const node of elementsOf(root).filter((element) => !isClosing(element))) {
    await act(async () => node.dispatch('click'));
    if (['INPUT', 'TEXTAREA'].includes(node.nodeName)) await act(async () => node.dispatch('keydown', null, { key: 'Enter' }));
  }
}

export function checkLoadedPopups(platform, open) {
  for (const [type, { request, asks, asksWithHeld = asks, shows }] of Object.entries(LOADED_POPUPS)) {
    const start = async (t, data) => {
      fillStore(data);
      const window = await open(t, type, request);
      const paths = () => window.service.asked.map(({ path }) => path).sort();
      return { ...window, paths };
    };

    test(`${platform}, ${type}: everything has its place from the start, and only the values come later`, async (t) => {
      const window = await start(t, OUTSIDE);
      const root = window.root();
      const before = elementsOf(root);
      assert.ok(before.length > 5);
      assert.ok(!before.some((node) => classOf(node).includes('animate-spin')));
      await window.answerAll();
      assert.equal(window.root(), root);

      assert.deepEqual(
        before.filter((node) => !isIn(node, root) && !isReplaced(node)).map((node) => `${node.nodeName} ${classOf(node)}`),
        [],
      );

      for (const shown of shows) {
        if (shown instanceof RegExp) assert.match(textOf(root), shown);
        else for (const [name, value] of Object.entries(shown)) assert.equal(elementsOf(root).find((node) => (node.name ?? node.attributes.name) === name).value, value);
      }
    });

    test(`${platform}, ${type}: before the answers, no field looks different, no choice looks made, and what is unknown takes nothing`, async (t) => {
      const window = await start(t, OUTSIDE);
      const named = shows.flatMap((shown) => (shown instanceof RegExp ? [] : Object.keys(shown)));
      const field = (name) => elementsOf(window.root()).find((node) => (node.name ?? node.attributes.name) === name);
      const isInert = (node) => isWithin(node, (parent) => 'inert' in (parent.attributes ?? {}));
      for (const name of named) assert.deepEqual([field(name).value ?? '', isInert(field(name)), 'disabled' in field(name).attributes], ['', true, false], name);
      const unknown = elementsOf(window.root()).filter(isInert);
      for (const select of unknown.filter((node) => node.nodeName === 'SELECT')) assert.equal((select.options.find((option) => option.selected) ?? select.options[0]).value, '');
      for (const radio of unknown.filter((node) => (node.type ?? node.attributes.type) === 'radio')) assert.equal(radio.checked, false);
      await window.answerAll();
      assert.deepEqual(elementsOf(window.root()).filter(isInert), []);
    });

    test(`${platform}, ${type}: before the answers, nothing that is pressed sends anything`, async (t) => {
      const window = await start(t, OUTSIDE);
      await pressEverything(window.root());
      assert.deepEqual(window.sent(), []);
    });

    for (const [name, data, asked] of [
      ['about something that the App does not have', OUTSIDE, asks],
      ['about something that the App has', HELD, asksWithHeld],
    ]) {
      test(`${platform}, ${type}: ${name}, it asks for ${asked.join(', ') || 'nothing'}`, async (t) => {
        const window = await start(t, data);
        await window.answerAll();
        assert.deepEqual(window.paths(), asked);
      });
    }

    test(`${platform}, ${type}: opened before the data of the App is there, it waits for that and not for Main Service`, async (t) => {
      const window = await start(t, NOTHING);
      assert.deepEqual(window.paths(), []);
      await act(async () => fillStore(HELD));
      await window.answerAll();
      assert.deepEqual(window.paths(), asksWithHeld);
    });

    for (const [failure, { reply }] of Object.entries(FAILURES).filter(([, { isSessionEnd }]) => !isSessionEnd)) {
      test(`${platform}, ${type}: after ${failure} it stays as it is, without a message, and sends nothing`, async (t) => {
        const window = await start(t, OUTSIDE);
        const root = window.root();
        const before = elementsOf(root).length;
        await window.answerAll(reply);
        assert.deepEqual([window.root(), elementsOf(root).length, window.dialogs()], [root, before, []]);
        if (asks.length) await pressEverything(root);
        assert.deepEqual(window.sent(), []);
      });
    }
  }
}
