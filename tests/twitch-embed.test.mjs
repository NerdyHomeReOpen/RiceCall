import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import ReactMarkdown from 'react-markdown';
import { getSchema } from '@tiptap/core';
import StarterKit from '@tiptap/starter-kit';

const { TwitchNode } = await import('@/extensions/embed-node');
const { REHYPE_PLUGINS } = await import('@/utils/markdown-allowlist');
const { fromTags } = await import('@/utils/tag-converter');
const CHROME = 'Mozilla/5.0 Chrome/142.0.0.0 Safari/537.36';
const ELECTRON = 'Mozilla/5.0 ricecall/0.5.0 Chrome/142.0.0.0 Electron/39.0.0 Safari/537.36';
const schema = getSchema([StarterKit, TwitchNode]);

function openPage(t, address, userAgent) {
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  globalThis.window = { location: new URL(address) };
  Object.defineProperty(globalThis, 'navigator', { value: { userAgent }, configurable: true });

  t.after(() => {
    delete globalThis.window;
    Object.defineProperty(globalThis, 'navigator', previous);
  });
}

const show = (channel) => renderToStaticMarkup(createElement(ReactMarkdown, { rehypePlugins: REHYPE_PLUGINS }, fromTags(`<tw data-tw="${channel}"></tw>`)));

const shownAddress = (channel) =>
  show(channel)
    .match(/ src="([^"]+)"/)?.[1]
    .replaceAll('&amp;', '&');

const editorAddress = (channel) => schema.nodes.tw.spec.toDOM(schema.nodes.tw.create({ embedId: channel }))[1].src;
const twitch = (parent) => `https://player.twitch.tv/?channel=some_channel&autoplay=true&parent=${parent}`;

const PAGES = [
  ['the web App', 'https://app-dev.ricecall.com/', CHROME, 'app-dev.ricecall.com'],
  ['the web App on another domain', 'https://preview.example.dev/auth?a=1', CHROME, 'preview.example.dev'],
  ['the web App in development', 'http://localhost:3000/', CHROME, 'localhost'],
  ['the desktop App', 'app://-/popup?type=channelSetting', ELECTRON, 'localhost'],
  ['the desktop App in development', 'http://localhost:3000/', ELECTRON, 'localhost'],
];

for (const [name, address, userAgent, parent] of PAGES) {
  test(`${name} names ${parent} as the page that shows a Twitch stream`, (t) => {
    openPage(t, address, userAgent);
    assert.equal(shownAddress('some_channel'), twitch(parent));
    assert.equal(editorAddress('some_channel'), twitch(parent));
  });
}

for (const channel of ['a&amp;parent=example.com', 'a&b', 'a&quot;b', 'a/b', 'a b', 'a?b', 'a#b', 'a%26b', '']) {
  test(`a Twitch channel named ${JSON.stringify(channel)} is not shown on the web`, (t) => {
    openPage(t, 'https://app-dev.ricecall.com/', CHROME);
    assert.doesNotMatch(show(channel), /<iframe|player\.twitch/);
  });
}

test('an iframe that names another page is not shown on the web', (t) => {
  openPage(t, 'https://app-dev.ricecall.com/', CHROME);
  const iframe = (parent) => `<iframe data-tw="some_channel" src="${twitch(parent)}"></iframe>`;
  const render = (html) => renderToStaticMarkup(createElement(ReactMarkdown, { rehypePlugins: REHYPE_PLUGINS }, html));
  assert.match(render(iframe('app-dev.ricecall.com')), /<iframe/);
  assert.equal(render(iframe('example.com')), '');
});
