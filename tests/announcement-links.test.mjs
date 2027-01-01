// A link of an official announcement never takes the App away: a path of the website opens there, as every other address opens outside.
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { test } from 'node:test';
import { act, createElement } from 'react';

import { draw } from './window-stubs.mjs';

// It needs a real browser, and here only the press on the announcement matters.
const DOMPURIFY = 'export default { sanitize: () => ({ querySelectorAll: () => [], innerHTML: "" }) };';

registerHooks({
  resolve: (specifier, context, nextResolve) => (specifier === 'dompurify' ? { url: 'stub-purify:', format: 'module', shortCircuit: true } : nextResolve(specifier, context)),
  load: (url, context, nextLoad) => (url === 'stub-purify:' ? { format: 'module', source: DOMPURIFY, shortCircuit: true } : nextLoad(url, context)),
});

globalThis.HTMLImageElement ??= class {};

const { default: AnnouncementContent } = await import('@/components/features/announcement-content');
const { default: ImageViewerProvider } = await import('@/providers/ImageViewer');

for (const [href, opened] of [
  ['/vip', ['https://website.example/vip']],
  ['/vip?from=app#price', ['https://website.example/vip?from=app#price']],
  ['#price', ['https://website.example/#price']],
  ['https://ricecall.com/vip', []],
]) {
  test(`a click on ${href} opens ${opened[0] ?? 'nothing by itself, as the browser does it'}`, async (t) => {
    const addresses = [];
    const { open } = window;
    window.open = (address, target) => void addresses.push([address, target]);
    t.after(() => void (window.open = open));
    const page = await draw(t, createElement(ImageViewerProvider, null, createElement(AnnouncementContent, { content: 'text' })));
    const [content] = page.all((node) => node.attributes.class?.includes('announcement-content'));
    content.closest = (selector) => (selector === 'a' ? { getAttribute: () => href } : null);
    let isPrevented = false;
    await act(async () => content.dispatch('click', null, { preventDefault: () => void (isPrevented = true) }));
    assert.deepEqual([addresses, isPrevented], [opened.map((address) => [address, '_blank']), opened.length > 0]);
  });
}
