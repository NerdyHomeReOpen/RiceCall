import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import { createElement, useRef } from 'react';

import { Node } from './dom-stubs.mjs';
import { draw } from './window-stubs.mjs';

const { useMessageAreaContextMenu } = await import('@/hooks/context-menus/useMessageAreaContextMenu');
const { useDirectMessageAreaContextMenu } = await import('@/hooks/context-menus/useDirectMessageAreaContextMenu');
const noop = () => {};
const copied = [];

navigator.clipboard = { writeText: async (text) => void copied.push(text) };

// The area with the messages, one message inside and one element outside.
const area = new Node(1, 'DIV');

area.contains = (node) => !!area.find((own) => own === node);

const message = area.appendChild(new Node(1, 'P'));
const elsewhere = new Node(1, 'P');

function select(anchorNode, text) {
  window.getSelection = () => ({ anchorNode, toString: () => text });
}

afterEach(() => {
  copied.length = 0;
  delete window.getSelection;
});

const MENUS = {
  'messages of a channel': [useMessageAreaContextMenu, ['clean-up-message', 'channel-event']],
  'messages between two people': [useDirectMessageAreaContextMenu, []],
};

for (const [name, [useMenu, others]] of Object.entries(MENUS)) {
  const build = async (t) => {
    let menu;

    const Screen = () => {
      const messageAreaRef = useRef(area);
      menu = useMenu({ messageAreaRef, isAnnouncementVisible: true, onOpenAnnouncement: noop, onClearMessages: noop });
      return null;
    };

    await draw(t, createElement(Screen));
    return menu.buildContextMenu().filter((item) => item.isShown ?? true);
  };

  test(`selected text can be copied: ${name}`, async (t) => {
    select(message, 'hello');
    const items = await build(t);

    assert.deepEqual(
      items.map((item) => item.id).filter((id) => id !== 'separator'),
      ['copy', ...others],
    );

    // Opening the menu may move the selection, so the text is the one from that moment.
    select(message, 'other');

    items[0].onClick();
    assert.deepEqual(copied, ['hello']);
  });

  test(`there is nothing to copy without a selection among the messages: ${name}`, async (t) => {
    for (const [node, text] of [
      [null, ''],
      [message, ''],
      [elsewhere, 'hello'],
    ]) {
      select(node, text);

      assert.deepEqual(
        (await build(t)).filter((item) => item.id === 'copy'),
        [],
      );
    }
  });
}
