import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import ReactMarkdown from 'react-markdown';

const { EMOJIS } = await import('@/constants');
const { REHYPE_PLUGINS } = await import('@/utils/markdown-allowlist');
const { fromTags } = await import('@/utils/tag-converter');

// React puts a preload link for every image in front of the content.
const render = (markdown) => renderToStaticMarkup(createElement(ReactMarkdown, { rehypePlugins: REHYPE_PLUGINS }, fromTags(markdown))).replace(/^(<link rel="preload"[^>]*>)+/, '');

test('the message component renders with the allowlist', () => {
  const component = readFileSync(new URL('../src/components/features/markdown-content/index.tsx', import.meta.url), 'utf8');
  assert.match(component, /rehypePlugins=\{REHYPE_PLUGINS\}/);
});

test('Markdown keeps its elements and attributes', () => {
  assert.equal(render('#### Title'), '<h4>Title</h4>');
  assert.equal(render('3. three'), '<ol start="3">\n<li>three</li>\n</ol>');
  assert.equal(render('[link](https://ricecall.com "tip")'), '<p><a href="https://ricecall.com" title="tip">link</a></p>');
  assert.equal(render('![image](https://ricecall.com/a.png)'), '<p><img src="https://ricecall.com/a.png" alt="image"/></p>');
  assert.match(render('```js\nconst a = 1;\n```'), /<pre><code class="hljs language-js"><span class="hljs-keyword">const<\/span>/);
});

test('editor styles, tables and emojis stay', () => {
  assert.equal(render('<span style="color:red">red</span>'), '<p><span style="color:red">red</span></p>');
  assert.match(render('<table class="wide"><tbody><tr><td style="color:red">1</td></tr></tbody></table>'), /^<table class="wide"><tbody><tr><td style="color:red">1<\/td>/);
  const [{ code, path }] = EMOJIS;
  assert.equal(render(`hi :${code}:`), `<p>hi <img data-emoji="${code}" loading="lazy" class="markdown-emoji" alt=":${code}:" src="${path}"/></p>`);
});

test('user tags show the name, gender and level', () => {
  assert.equal(
    render('<tag data-tag="Alice-5-female"></tag>'),
    '<p><span data-name="Alice"><span class="markdown-user-icon permission-female permission-lv-5"></span><span class="markdown-user-name">Alice</span></span></p>',
  );
});

test('the three video embeds keep their address', () => {
  const embeds = {
    '<yt data-yt="abc-1_2"></yt>': 'https://www.youtube.com/embed/abc-1_2?autoplay=1',
    '<tw data-tw="some_channel"></tw>': 'https://player.twitch.tv/?channel=some_channel&amp;autoplay=true&amp;parent=localhost',
    '<kick data-kick="someone"></kick>': 'https://player.kick.com/someone',
  };

  for (const [tag, address] of Object.entries(embeds)) {
    const html = render(tag);
    assert.ok(html.startsWith('<iframe '), html);
    assert.ok(html.includes(`src="${address}"`), html);
    assert.ok(html.includes('class="markdown-embed-video"'), html);
  }
});

test('other elements, attributes and embeds are left out', () => {
  assert.equal(render('<form>a</form>'), '');
  assert.equal(render('<span title="tip" lang="en">text</span>'), '<p><span title="tip">text</span></p>');
  assert.equal(render('<iframe src="https://ricecall.com"></iframe>'), '');
  assert.equal(render('<iframe data-yt="abc" src="https://ricecall.com"></iframe>'), '');
});
