import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { test } from 'node:test';
import { act, createElement, Fragment } from 'react';

import { document } from './dom-stubs.mjs';
import { actions, draw, getDefaultServer, getDefaultUser, store, textOf } from './window-stubs.mjs';

// The real one scrolls a real list.
const LOCATE_ME = 'const noop = () => {}; const context = new Proxy({}, { get: () => noop }); export const useLocateMeContext = () => context;';

registerHooks({
  resolve: (specifier, context, nextResolve) => (specifier === '@/providers/LocateMe' ? { url: 'provider:locate-me', format: 'module', shortCircuit: true } : nextResolve(specifier, context)),
  load: (url, context, nextLoad) => (url === 'provider:locate-me' ? { format: 'module', source: LOCATE_ME, shortCircuit: true } : nextLoad(url, context)),
});

const observers = new Set();

globalThis.MutationObserver = class {
  constructor(callback) {
    this.callback = callback;
  }

  observe = () => void observers.add(this);
  disconnect = () => void observers.delete(this);
};

globalThis.getComputedStyle = (node) => ({ pointerEvents: 'disabled' in node.attributes ? 'none' : 'auto' });

const windowListeners = new Map();

window.addEventListener = (type, listener) => void windowListeners.set(type, listener);

const { default: Tooltip } = await import('@/components/ui/tooltip');
const { getTooltipPosition } = await import('@/utils/menu-position');
const { default: ServerPageSidebar } = await import('@/components/views/pages/server/ServerPageSidebar');
const WINDOW = { width: 800, height: 600 };

test('a tooltip is below the pointer, 2 px to its left', () => {
  assert.deepEqual(getTooltipPosition({ x: 100, y: 200 }, { width: 60, height: 21 }, WINDOW), { x: 98, y: 221 });
});

test('a tooltip that has no room below goes above the pointer, without covering it', () => {
  assert.equal(getTooltipPosition({ x: 100, y: 558 }, { width: 60, height: 21 }, WINDOW).y, 579);
  const { y } = getTooltipPosition({ x: 100, y: 559 }, { width: 60, height: 21 }, WINDOW);
  assert.ok(y + 21 < 559, `it ends at ${y + 21}`);
});

test('a tooltip stays between the sides of the window', () => {
  assert.equal(getTooltipPosition({ x: 790, y: 200 }, { width: 60, height: 21 }, WINDOW).x, 740);
  assert.equal(getTooltipPosition({ x: 0, y: 200 }, { width: 60, height: 21 }, WINDOW).x, 0);
  assert.equal(getTooltipPosition({ x: 500, y: 200 }, { width: 800, height: 36 }, WINDOW).x, 0);
});

test('a tooltip in a window with room neither below nor above shows its first line', () => {
  assert.equal(getTooltipPosition({ x: 20, y: 30 }, { width: 60, height: 50 }, { width: 200, height: 60 }).y, 0);
});

async function open(t, element) {
  observers.clear();
  const page = await draw(t, createElement(Fragment, null, element, createElement(Tooltip)));
  t.mock.timers.enable({ apis: ['setTimeout'] });

  const send = (type, target, details) =>
    act(async () => document.listeners.filter((entry) => entry.type === type).forEach(({ listener }) => listener({ type, target, buttons: 0, relatedTarget: null, ...details })));

  const [shown] = [() => page.all((node) => node.attributes.role === 'tooltip')[0]];
  let place = 0;

  return {
    ...page,
    send,
    // The pointer goes to another place, on the element.
    move: async (target, details = {}) => {
      const event = { clientX: ++place, clientY: place, pointerType: 'mouse', ...details };
      await send('pointerover', target, event);
      await send('pointermove', target, event);
    },
    wait: (ms) => act(async () => t.mock.timers.tick(ms)),
    text: () => (shown() ? textOf(shown()) : null),
    part: (id) => page.all((node) => node.attributes.id === id)[0],
    // The browser tells an observer about a change of the page after it.
    change: () => act(async () => [...observers].forEach((observer) => observer.callback([], observer))),
  };
}

const PARTS = createElement(
  'div',
  { id: 'page' },
  createElement('div', { 'id': 'icon', 'data-tooltip': 'first line\nsecond line' }, createElement('span', { id: 'inside' })),
  createElement('div', { 'id': 'other', 'data-tooltip': 'other' }, createElement('span', { 'id': 'empty', 'data-tooltip': '' })),
  createElement('div', { id: 'plain' }),
  createElement('div', { id: 'list' }, createElement('div', { 'id': 'row', 'data-tooltip': 'row' })),
  createElement('div', { id: 'toolbar' }, createElement('button', { 'id': 'grey', 'data-tooltip': 'grey', 'disabled': true })),
);

test('a tooltip is shown when the pointer has rested on the element for half a second', async (t) => {
  const page = await open(t, PARTS);
  await page.move(page.part('icon'));
  await page.wait(499);
  assert.equal(page.text(), null);
  await page.wait(1);
  assert.equal(page.text(), 'first line\nsecond line');
});

test('a pointer that still moves waits for its rest, and an open tooltip stays while it moves on the element', async (t) => {
  const page = await open(t, PARTS);
  await page.move(page.part('icon'));
  await page.wait(400);
  await page.move(page.part('inside'));
  await page.wait(400);
  assert.equal(page.text(), null);
  await page.wait(100);
  assert.notEqual(page.text(), null);
  await page.move(page.part('icon'));
  assert.notEqual(page.text(), null);
});

test('leaving the element, or the window, closes the tooltip at once', async (t) => {
  const page = await open(t, PARTS);

  for (const leave of [() => page.move(page.part('plain')), () => page.send('pointerout', page.part('icon'))]) {
    await page.move(page.part('icon'));
    await page.wait(500);
    assert.notEqual(page.text(), null);
    await leave();
    assert.equal(page.text(), null);
    await page.wait(1_000);
    assert.equal(page.text(), null);
  }
});

test('the next element shows its own tooltip after its own half second', async (t) => {
  const page = await open(t, PARTS);
  await page.move(page.part('icon'));
  await page.wait(500);
  await page.move(page.part('other'));
  assert.equal(page.text(), null);
  await page.wait(500);
  assert.equal(page.text(), 'other');
});

test('pressing, typing, scrolling and leaving for another window close the tooltip and stop one that is about to open', async (t) => {
  const page = await open(t, PARTS);

  const closings = {
    press: () => page.send('pointerdown', page.part('row')),
    key: () => page.send('keydown', page.part('plain')),
    scroll: () => page.send('scroll', page.part('list')),
    blur: () => act(async () => windowListeners.get('blur')()),
  };

  for (const [name, close] of Object.entries(closings)) {
    for (const waited of [500, 300]) {
      await page.move(page.part('plain'));
      await page.move(page.part('row'));
      await page.wait(waited);
      assert.equal(page.text(), waited === 500 ? 'row' : null, name);
      await close();
      assert.equal(page.text(), null, name);
      await page.wait(1_000);
      assert.equal(page.text(), null, name);
    }
  }
});

test('a list that scrolls somewhere else leaves the tooltip open', async (t) => {
  const page = await open(t, PARTS);
  await page.move(page.part('icon'));
  await page.wait(500);
  await page.send('scroll', page.part('list'));
  assert.notEqual(page.text(), null);
});

test('no tooltip opens while something is dragged', async (t) => {
  const page = await open(t, PARTS);
  await page.move(page.part('icon'), { buttons: 1 });
  await page.wait(1_000);
  assert.equal(page.text(), null);
});

test('an open tooltip follows its element: another text, no text, and an element that is gone', async (t) => {
  const page = await open(t, PARTS);
  const icon = page.part('icon');
  await page.move(icon);
  await page.wait(500);
  icon.setAttribute('data-tooltip', 'another');
  await page.change();
  assert.equal(page.text(), 'another');
  icon.setAttribute('data-tooltip', '');
  await page.change();
  assert.equal(page.text(), null);
  await page.move(page.part('row'));
  await page.wait(500);
  assert.equal(page.text(), 'row');
  const row = page.part('row');
  const list = row.parentNode;
  list.removeChild(row);
  await page.change();
  assert.equal(page.text(), null);
  list.appendChild(row);
});

test('an open tooltip stays in its place when its text changes after the pointer moved on', async (t) => {
  const page = await open(t, PARTS);
  const icon = page.part('icon');
  const place = () => page.all((node) => node.attributes.role === 'tooltip')[0].style.left;
  await page.move(icon, { clientX: 100, clientY: 100 });
  await page.wait(500);
  assert.equal(place(), '98px');
  await page.move(icon, { clientX: 110, clientY: 100 });
  icon.setAttribute('data-tooltip', 'another');
  await page.change();
  assert.equal(page.text(), 'another');
  assert.equal(place(), '98px');
});

test('an open tooltip closes when the page around its element is hidden', async (t) => {
  const page = await open(t, PARTS);
  await page.move(page.part('row'));
  await page.wait(500);
  assert.equal(page.text(), 'row');
  page.part('page').style.display = 'none';
  await page.change();
  assert.equal(page.text(), null);
});

test('an empty text shows nothing, not the one around it either', async (t) => {
  const page = await open(t, PARTS);
  await page.move(page.part('empty'));
  await page.wait(1_000);
  assert.equal(page.text(), null);
});

test('a disabled button shows its tooltip, although the pointer goes through it', async (t) => {
  const page = await open(t, PARTS);
  const [toolbar, grey] = [page.part('toolbar'), page.part('grey')];
  grey.getBoundingClientRect = () => ({ left: 100, right: 120, top: 10, bottom: 30 });
  await page.move(toolbar, { clientX: 110, clientY: 20 });
  await page.wait(500);
  assert.equal(page.text(), 'grey');
  await page.move(toolbar, { clientX: 121, clientY: 20 });
  assert.equal(page.text(), null);
});

test('the latency is shown for its icon only, never by the place where it would be', async (t) => {
  store.dispatch(actions.setUser(getDefaultUser({ userId: 'me' })));
  store.dispatch(actions.setCurrentServer(getDefaultServer({ serverId: 'server' })));
  const page = await open(t, createElement(ServerPageSidebar));
  const holders = page.all((node) => node.childNodes.some((child) => child.nodeName === '#text' && /latency/.test(child.nodeValue)) || /latency/.test(node.textContent ?? ''));
  assert.equal(holders.length, 0, 'the text is on the page without the pointer');
  const icon = page.all((node) => /latency/.test(node.attributes['data-tooltip'] ?? ''))[0];
  await page.move(icon);
  await page.wait(500);
  assert.match(page.text(), /^latency.*\naudio-latency/);
  await page.move(icon.parentNode);
  assert.equal(page.text(), null);
});
