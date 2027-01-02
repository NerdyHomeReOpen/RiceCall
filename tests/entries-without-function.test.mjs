// What has no function yet is grey and cannot be clicked, and what is only a text or a sign does not look like a link or a button.
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { test } from 'node:test';
import { createElement } from 'react';

import { actions, draw, getDefaultServer, getDefaultUser, openWindow, store } from './window-stubs.mjs';

// The loading box needs the page around it.
registerHooks({
  resolve: (specifier, context, nextResolve) => (specifier === '@/providers/Loading' ? { url: 'provider:loading', format: 'module', shortCircuit: true } : nextResolve(specifier, context)),
  load: (url, context, nextLoad) =>
    url === 'provider:loading' ? { format: 'module', source: 'export const useLoading = () => ({ getIsLoading: () => false, loadServer: () => {} });', shortCircuit: true } : nextLoad(url, context),
});

const { default: FriendPageSidebar } = await import('@/components/views/pages/friend/FriendPageSidebar');
const { default: HomePageHeader } = await import('@/components/views/pages/home/HomePageHeader');
const { default: ServerPageSidebar } = await import('@/components/views/pages/server/ServerPageSidebar');
const { default: LocateMeProvider } = await import('@/providers/LocateMe');

store.dispatch(actions.setUser(getDefaultUser({ userId: 'me' })));

const server = getDefaultServer({ serverId: 'server', name: 'Group' });
const receiverMember = { ...getDefaultUser({ userId: 'other', name: 'Ann', displayId: 'ann01' }), properties: { contribution: 0 } };
const classesOf = (node) => node.attributes.class.split(' ');

for (const [name, open, pictures] of [
  ['the arrows of the home page', (t) => draw(t, createElement(HomePageHeader, {})), ['icon_left_arrow.png', 'icon_right_arrow.png']],
  ['the arrows of the friend search', (t) => draw(t, createElement(FriendPageSidebar)), ['search_pre.png', 'search_next.png']],
  ['the show in the apps of a group', (t) => openWindow(t, 'serverApp'), ['widget_Show.png']],
]) {
  test(`${name}: grey`, async (t) => {
    const page = await open(t);

    for (const picture of pictures) {
      let node = page.all((node) => node.attributes.class?.includes(picture))[0];
      while (node && !classesOf(node).includes('disabled')) node = node.parentNode?.attributes?.class ? node.parentNode : null;
      assert.ok(node, picture);
    }
  });
}

for (const [name, type, records, text, buttons] of [
  ['the group to apply to', 'applyMember', { server }, 'Group', []],
  ['the group of a sent application', 'applyMember', { server, memberApplication: { description: 'hello' } }, 'Group', ['modify']],
  ['the person to invite', 'inviteMember', { serverId: 'server', receiverMember }, 'Ann (ann01)', []],
  ['the person of a sent invitation', 'inviteMember', { serverId: 'server', receiverMember, memberInvitation: { description: 'hello' } }, 'Ann (ann01)', ['modify']],
]) {
  test(`${name}: the name is no link`, async (t) => {
    const window = await openWindow(t, type, records);
    const isLink = () => classesOf(window.all((node) => node.ownText === text)[0]).includes('link-text');
    assert.equal(isLink(), false);

    for (const button of buttons) {
      await window.click(button);
      assert.equal(isLink(), false);
    }
  });
}

test('the sign for the connection only tells how it is, so it does not look like a button', async (t) => {
  const page = await draw(t, createElement(LocateMeProvider, null, createElement(ServerPageSidebar)));
  const [sign] = page.all((node) => node.attributes.class?.includes('NetworkStatus.png'));
  assert.ok(sign.attributes['data-tooltip']);
  assert.ok(!classesOf(sign).includes('cursor-pointer'));
});
