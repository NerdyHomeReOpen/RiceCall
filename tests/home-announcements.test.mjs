// The announcements on the home page go on by themselves, also when there were none at first.
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { test } from 'node:test';
import { act, createElement } from 'react';

import { Node } from './dom-stubs.mjs';
import { actions, draw, store } from './window-stubs.mjs';

registerHooks({
  resolve: (specifier, context, nextResolve) => (specifier === '@/providers/Loading' ? { url: 'provider:loading', format: 'module', shortCircuit: true } : nextResolve(specifier, context)),
  load: (url, context, nextLoad) => (url === 'provider:loading' ? { format: 'module', source: 'export const useLoading = () => ({});', shortCircuit: true } : nextLoad(url, context)),
});

const { default: HomePageContent } = await import('@/components/views/pages/home/HomePageContent');
const { ANNOUNCEMENT_SLIDE_INTERVAL } = await import('@/constants');
const WIDTH = 800;
const announcement = (announcementId) => ({ announcementId, title: `Announcement ${announcementId}`, content: '', attachmentUrl: null, publishedAt: 100 - announcementId });
const setList = (...ids) => act(async () => void store.dispatch(actions.setAnnouncements(ids.map(announcement))));

async function open(t, ...ids) {
  t.mock.timers.enable({ apis: ['setInterval'] });
  let place = 0;
  Node.prototype.scrollTo = ({ left }) => void (place = left);
  Object.defineProperty(Node.prototype, 'clientWidth', { value: WIDTH, configurable: true });

  t.after(() => {
    delete Node.prototype.scrollTo;
    delete Node.prototype.clientWidth;
  });

  await setList(...ids);
  await draw(t, createElement(HomePageContent, { onAnnouncementSelect: () => {} }));
  return { shown: () => place / WIDTH, wait: () => act(async () => t.mock.timers.tick(ANNOUNCEMENT_SLIDE_INTERVAL)) };
}

test('announcements that come after a while without any are shown in turn', async (t) => {
  const page = await open(t);
  await page.wait();
  await page.wait();
  await setList(1, 2, 3);
  assert.equal(page.shown(), 0);
  await page.wait();
  assert.equal(page.shown(), 1);
  await page.wait();
  await page.wait();
  assert.equal(page.shown(), 0);
});

test('the place is one that is there after the list got shorter', async (t) => {
  const page = await open(t, 1, 2, 3);
  await page.wait();
  await page.wait();
  assert.equal(page.shown(), 2);
  await setList(1, 2);
  assert.ok([0, 1].includes(page.shown()));
  const before = page.shown();
  await page.wait();
  assert.equal(page.shown(), (before + 1) % 2);
});
