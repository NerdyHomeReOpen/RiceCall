// An invitation leads to the group whose ID it has and to no other, also when the search finds others whose names contain it.
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { test } from 'node:test';
import { createElement } from 'react';

import { calls, draw, getDefaultServer } from './window-stubs.mjs';

// It needs a real browser, and here only the press on the announcement matters.
const DOMPURIFY = 'export default { sanitize: () => ({ querySelectorAll: () => [], innerHTML: "" }) };';

registerHooks({
  resolve: (specifier, context, nextResolve) => (specifier === 'dompurify' ? { url: 'stub-purify:', format: 'module', shortCircuit: true } : nextResolve(specifier, context)),
  load: (url, context, nextLoad) => (url === 'stub-purify:' ? { format: 'module', source: DOMPURIFY, shortCircuit: true } : nextLoad(url, context)),
});

globalThis.HTMLImageElement ??= class {};

const { default: ActionLink } = await import('@/components/features/action-link');
const { default: AnnouncementContent } = await import('@/components/features/announcement-content');
const { default: ImageViewerProvider } = await import('@/providers/ImageViewer');
const LINK = 'https://ricecall.com/join?serverDisplayId=game';
const other = getDefaultServer({ serverId: 'other', displayId: '20', specialId: '', name: 'my game group' });
const byDisplayId = getDefaultServer({ serverId: 'wanted', displayId: 'game', specialId: '', name: 'Wanted' });
const bySpecialId = getDefaultServer({ serverId: 'wanted', displayId: '30', specialId: 'game', name: 'Wanted' });

// Draws the link, finds these groups, and presses it.
const PLACES = {
  'a message': async (t) => {
    const page = await draw(t, createElement(ActionLink, { href: LINK }));
    return { text: page.text, press: () => page.click('join-server') };
  },
  'an announcement': async (t) => {
    const page = await draw(t, createElement(ImageViewerProvider, null, createElement(AnnouncementContent, { content: `[join](${LINK})` })));
    const [content] = page.all((node) => node.attributes.class?.includes('announcement-content'));
    content.closest = (selector) => (selector === 'a' ? { getAttribute: () => LINK } : null);
    return { text: page.text, press: () => page.click(content) };
  },
};

for (const [place, open] of Object.entries(PLACES)) {
  const run = async (t, search) => {
    const selected = [];
    Object.assign(window.ipcRenderer, { searchServer: search, serverSelect: (data) => void selected.push([data.serverId, data.serverDisplayId]) });
    const { press, text } = await open(t);
    const shown = text();
    await press();
    return { selected, shown };
  };

  for (const [name, server] of Object.entries({ 'ID': byDisplayId, 'special ID': bySpecialId })) {
    test(`${place}: the group with this ${name} is entered, wherever it is in the list`, async (t) => {
      for (const data of [
        [server, other],
        [other, server],
      ]) {
        assert.deepEqual((await run(t, async () => ({ ok: true, data }))).selected, [['wanted', 'game']]);
        assert.deepEqual(calls.opened, []);
      }
    });
  }

  test(`${place}: without that group no other one is entered or named, and the App says so`, async (t) => {
    for (const data of [[other], []]) {
      const { selected, shown } = await run(t, async () => ({ ok: true, data }));
      assert.deepEqual([selected, calls.opened, calls.openedWith.map(({ message }) => message)], [[], ['dialogError'], ['message:server-not-found']]);
      assert.ok(!shown.includes(other.name), shown);
    }
  });

  test(`${place}: a search that fails enters nothing and says why`, async (t) => {
    const { selected } = await run(t, async () => ({ ok: false, error: { status: 0, message: 'message:request-timeout' } }));
    assert.deepEqual([selected, calls.openedWith.map(({ message }) => message)], [[], ['message:request-timeout']]);
  });
}
