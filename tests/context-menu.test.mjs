import assert from 'node:assert/strict';
import { test } from 'node:test';
import { act, createElement } from 'react';

import { Node, document } from './dom-stubs.mjs';

const { createRoot } = await import('react-dom/client');
const { modules } = await import('@/main/modules');
const { default: ContextMenuProvider, useContextMenu } = await import('@/providers/ContextMenu');
const { useVoiceModeContextMenu } = await import('@/hooks/context-menus/useVoiceModeContextMenu');
const MENUS = { 'context menu': 'showContextMenu', 'mic menu': 'showMicContextMenu' };
const isMenu = (node) => node.attributes.class?.includes('context-menu-container');
const isDisabled = (node) => node.attributes.class?.split(' ').includes('disabled');
const findItem = (label) => document.body.find((node) => node.nodeType === 1 && node.ownText === label);

// What the pointer hits: nothing disabled takes part, because .disabled sets pointer-events to none, so the element behind it gets the click.
function hit(node) {
  let target = node;
  for (let current = node; current; current = current.parentNode) if (isDisabled(current)) target = current.parentNode;
  return target;
}

// Shows a menu; build may use hooks, as the hooks that build the App's menus do.
async function openMenu(t, show, build) {
  let menu;
  let hovered = null;

  const Screen = () => {
    const items = build();
    menu = useContextMenu();
    menu.open = () => menu[show](0, 0, 'right-bottom', items);
    return null;
  };

  const container = document.body.appendChild(new Node(1, 'DIV'));
  const root = createRoot(container);
  await act(async () => root.render(createElement(ContextMenuProvider, null, createElement(Screen))));
  await act(async () => menu.open());

  t.after(async () => {
    await act(async () => root.unmount());
    document.body.removeChild(container);
  });

  const click = (node) => act(async () => hit(node).dispatch('click'));

  return {
    hover: async (label) => {
      const target = findItem(label);

      await act(async () => {
        if (hovered) hovered.dispatch('mouseout', target);
        else target.dispatch('mouseover');
      });

      hovered = target;
    },
    click: (label) => click(findItem(label)),
    clickSeparator: () => click(document.body.find((node) => node.attributes.class?.includes('menu-separator'))),
    clickMenuOf: (label) => click(findItem(label).parentNode),
    isOpen: () => !!document.body.find(isMenu),
  };
}

for (const [name, show] of Object.entries(MENUS)) {
  // Every item reports itself, except the one that only opens its submenu.
  const build = (done) => {
    const item = (id, more) => ({ id, label: id, onClick: () => done.push(id), ...more });

    return () => [
      item('plain'),
      item('parent', {
        hasSubmenu: true,
        submenuItems: [item('child'), { id: 'separator', label: '' }, item('disabled child', { isDisabled: true }), item('inner parent', { hasSubmenu: true, submenuItems: [item('grandchild')] })],
      }),
      { id: 'group', label: 'group', hasSubmenu: true, submenuItems: [item('member')] },
    ];
  };

  test(`${name}: an item of a submenu runs its own action only and closes the menu`, async (t) => {
    const done = [];
    const menu = await openMenu(t, show, build(done));
    await menu.hover('parent');
    await menu.click('child');
    assert.deepEqual(done, ['child']);
    assert.equal(menu.isOpen(), false);
  });

  test(`${name}: an item of a submenu in a submenu runs its own action only and closes the menu`, async (t) => {
    const done = [];
    const menu = await openMenu(t, show, build(done));
    await menu.hover('parent');
    await menu.hover('inner parent');
    await menu.click('grandchild');
    assert.deepEqual(done, ['grandchild']);
    assert.equal(menu.isOpen(), false);
  });

  for (const [place, click] of Object.entries({
    'a disabled item of a submenu': (menu) => menu.click('disabled child'),
    'a separator of a submenu': (menu) => menu.clickSeparator(),
    'the space around the items of a submenu': (menu) => menu.clickMenuOf('child'),
  })) {
    test(`${name}: ${place} does nothing and the menu stays`, async (t) => {
      const done = [];
      const menu = await openMenu(t, show, build(done));
      await menu.hover('parent');
      await click(menu);
      assert.deepEqual(done, []);
      assert.equal(menu.isOpen(), true);
    });
  }

  for (const label of ['plain', 'parent']) {
    test(`${name}: an item of the menu itself still runs its action: ${label}`, async (t) => {
      const done = [];
      const menu = await openMenu(t, show, build(done));
      await menu.hover(label);
      await menu.click(label);
      assert.deepEqual(done, [label]);
      assert.equal(menu.isOpen(), false);
    });
  }

  test(`${name}: an item that only opens a submenu still closes the menu, and so does the submenu's item`, async (t) => {
    const done = [];
    const menu = await openMenu(t, show, build(done));
    await menu.hover('group');
    await menu.click('group');
    assert.equal(menu.isOpen(), false);
    const again = await openMenu(t, show, build(done));
    await again.hover('group');
    await again.click('member');
    assert.deepEqual(done, ['member']);
    assert.equal(again.isOpen(), false);
  });
}

test('only items with a submenu have the arrow, next to their own icon', async (t) => {
  await openMenu(t, 'showContextMenu', () => [
    { id: 'plain', label: 'plain', icon: 'report' },
    { id: 'parent', label: 'parent', icon: 'help-center', hasSubmenu: true, submenuItems: [{ id: 'child', label: 'child' }] },
  ]);

  const shown = (label) => [findItem(label).attributes['data-type'], !!findItem(label).attributes['data-has-submenu']];
  assert.deepEqual(shown('parent'), ['help-center', true]);
  assert.deepEqual(shown('plain'), ['report', false]);
});

test('a submenu waits for the pointer that crosses another item on the way, and closes when it stays away', async (t) => {
  const group = (id, child) => ({ id, label: id, hasSubmenu: true, submenuItems: [{ id: child, label: child }] });
  const menu = await openMenu(t, 'showContextMenu', () => [group('first', 'child of first'), group('second', 'child of second'), { id: 'plain', label: 'plain' }]);
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const wait = (ms) => act(async () => t.mock.timers.tick(ms));
  const open = () => ['child of first', 'child of second'].filter(findItem);
  await menu.hover('first');
  assert.deepEqual(open(), ['child of first']);

  for (const crossed of ['second', 'plain']) {
    await menu.hover(crossed);
    await wait(100);
    await menu.hover('child of first');
    await wait(1_000);
    assert.deepEqual(open(), ['child of first'], crossed);
  }

  await menu.hover('second');
  await wait(1_000);
  assert.deepEqual(open(), ['child of second']);
  await menu.hover('plain');
  await wait(1_000);
  assert.deepEqual(open(), []);
});

for (const [label, sent] of Object.entries({
  'forbid-queue': ['editChannel', { serverId: 'server', channelId: 'channel', update: { forbidQueue: true } }],
  'control-queue': ['controlQueue', { serverId: 'server', channelId: 'channel' }],
  'queue-speech': ['editChannel', { serverId: 'server', channelId: 'channel', update: { voiceMode: 'queue' } }],
})) {
  test(`choosing ${label} in the voice mode menu sends one change`, async (t) => {
    const requests = [];
    t.mock.getter(modules, 'default', () => ({ socketSend: (...args) => requests.push(args) }));

    const menu = await openMenu(t, 'showContextMenu', () =>
      useVoiceModeContextMenu({
        currentServer: { serverId: 'server' },
        currentChannel: { channelId: 'channel', voiceMode: 'queue', forbidQueue: false },
        permissionLevel: 8,
        isQueueControlled: false,
      }).buildContextMenu(),
    );

    await menu.hover('queue-speech');
    await menu.click(label);
    assert.deepEqual(requests, [sent]);
  });
}
