import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { test } from 'node:test';
import { act, createElement } from 'react';

import { Node, document } from './dom-stubs.mjs';

// next/image needs the real Next.js; a plain picture shows the same here.
registerHooks({
  resolve: (specifier, context, nextResolve) => (specifier === 'next/image' ? { url: 'stub:next/image', format: 'module', shortCircuit: true } : nextResolve(specifier, context)),
  load: (url, context, nextLoad) => {
    if (url !== 'stub:next/image') return nextLoad(url, context);
    const source = `import { createElement } from "${import.meta.resolve('react')}"; export default ({ src, alt, onClick }) => createElement('img', { src, alt, onClick });`;
    return { format: 'module', source, shortCircuit: true };
  },
});

const noop = () => {};
const { createRoot } = await import('react-dom/client');
const { default: ContextMenuProvider } = await import('@/providers/ContextMenu');
const { default: UserInfoCard } = await import('@/components/features/user-info-card');
const { getDefaultUser } = await import('@/utils/default');
const badge = (order) => ({ badgeId: `badge-${order}`, name: 'badge', description: '', iconUrl: `/badge-${order}.png`, properties: { displayNickname: '', order, showEndsAt: 0 } });

async function showCard(t, data) {
  for (const method of ['log', 'info', 'warn', 'error']) t.mock.method(console, method, noop);

  const member = {
    ...getDefaultUser({ name: 'Somebody', signature: 'A line about me', level: 12, xp: 40, requiredXp: 100 }),
    ...data,
    properties: { nickname: null, contribution: 2500, effectivePermissionLevel: 1 },
  };

  const container = document.body.appendChild(new Node(1, 'DIV'));
  const root = createRoot(container);
  await act(async () => root.render(createElement(ContextMenuProvider, null, createElement(UserInfoCard, { x: 0, y: 0, direction: 'right-bottom', member }))));

  t.after(async () => {
    await act(async () => root.unmount());
    document.body.removeChild(container);
  });

  const count = (matches) => {
    let found = 0;
    container.find((node) => void (matches(node) && found++));
    return found;
  };

  return {
    shows: (text) => !!container.find((node) => node.nodeType === 1 && node.ownText.includes(text)),
    titles: (text) => count((node) => node.attributes['data-tooltip']?.includes(text)),
    badges: () => count((node) => node.attributes.alt === 'badge_icon'),
  };
}

test('the card shows the signature, and the level with its points only as the tip of the level icon', async (t) => {
  const card = await showCard(t, { vip: 0 });
  assert.ok(card.shows('A line about me'));
  assert.ok(!card.shows('40/100'));
  assert.equal(card.titles('12'), 1);
});

test('the card of a VIP shows the level with its points', async (t) => {
  const card = await showCard(t, { vip: 3 });
  assert.ok(card.shows('40/100'));
  assert.ok(!card.shows('A line about me'));
});

test('the last row of the card shows as many badges as it has room for', async (t) => {
  const card = await showCard(t, { vip: 0, badges: Array.from({ length: 20 }, (_, i) => badge(i)) });
  assert.equal(card.badges(), 12);
});
