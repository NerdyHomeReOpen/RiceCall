import assert from 'node:assert/strict';
import { test } from 'node:test';

const { getMenuPosition, getSubmenuPosition } = await import('@/utils/menu-position');
const WINDOW = { width: 1000, height: 700 };
const MENU = { width: 120, height: 80 };

// The menu that the submenu belongs to, with the top of the item that opens it.
const menuAt = (left, top, width = 150) => ({ left, right: left + width, top });

const place = (parent, submenu = MENU, window = WINDOW) => getSubmenuPosition(parent, submenu, window);

test('a submenu opens to the right of its menu, at the height of its item', () => {
  assert.deepEqual(place(menuAt(300, 200)), { x: 450, y: 200 });
});

test('a submenu that would leave the window on the right opens to the left of its menu', () => {
  assert.equal(place(menuAt(730, 200)).x, 880);
  assert.equal(place(menuAt(731, 200)).x, 731 - 120);
  assert.equal(place(menuAt(840, 200)).x, 840 - 120);
});

test('a submenu does not cover its menu on either side', () => {
  for (let left = 0; left <= 850; left++) {
    const parent = menuAt(left, 200);
    const { x } = place(parent);
    assert.ok(x >= parent.right || x + MENU.width <= parent.left, `menu at ${left}`);
    assert.ok(x >= 0 && x + MENU.width <= WINDOW.width, `menu at ${left}`);
  }
});

test('a submenu without room on both sides takes the larger one and stays in the window', () => {
  const narrow = { width: 300, height: 700 };
  assert.equal(place(menuAt(100, 200), MENU, narrow).x, 0);
  assert.equal(place(menuAt(20, 200), { width: 200, height: 80 }, narrow).x, 100);
});

test('a submenu near the bottom of the window moves up', () => {
  assert.equal(place(menuAt(300, 650)).y, 610);
  assert.equal(place(menuAt(300, 20), { width: 120, height: 695 }).y, 10);
});

test('a menu opens to the side it is asked to and stays in the window', () => {
  const at = (x, y, direction) => getMenuPosition({ x, y, direction }, MENU, WINDOW);
  assert.deepEqual(at(300, 200, 'right-bottom'), { x: 300, y: 200 });
  assert.deepEqual(at(300, 200, 'left-top'), { x: 180, y: 120 });
  assert.deepEqual(at(990, 690, 'right-bottom'), { x: 870, y: 610 });
  assert.deepEqual(at(5, 5, 'left-top'), { x: 10, y: 10 });
});
