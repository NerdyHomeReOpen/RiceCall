import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import ReactMarkdown from 'react-markdown';

const { EMOJIS } = await import('@/constants');
const { REHYPE_PLUGINS } = await import('@/utils/markdown-allowlist');
const { fromTags } = await import('@/utils/tag-converter');
const { joinAnnouncement, splitAnnouncement } = await import('@/utils/announcement-video');

// React puts a preload link for every image in front of the content.
const render = (markdown) => renderToStaticMarkup(createElement(ReactMarkdown, { rehypePlugins: REHYPE_PLUGINS }, fromTags(markdown))).replace(/^(<link rel="preload"[^>]*>)+/, '');

test('the message component renders with the allowlist', () => {
  const component = readFileSync(new URL('../src/components/features/markdown-content/index.tsx', import.meta.url), 'utf8');
  assert.match(component, /rehypePlugins=\{REHYPE_PLUGINS\}/);
});

test('Markdown keeps its elements and attributes', () => {
  assert.equal(render('#### Title'), '<h4>Title</h4>');
  assert.equal(render('3. three'), '<ol start="3">\n<li>three</li>\n</ol>');
  assert.equal(render('[link](https://ricecall.com "tip")'), '<p><a href="https://ricecall.com" data-tooltip="tip">link</a></p>');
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
  assert.equal(render('<span title="tip" lang="en">text</span>'), '<p><span data-tooltip="tip">text</span></p>');
  assert.equal(render('<iframe src="https://ricecall.com"></iframe>'), '');
  assert.equal(render('<iframe data-yt="abc" src="https://ricecall.com"></iframe>'), '');
});

test('a video with a set size is as large as it says, and follows a text that is narrower', () => {
  const shown = render("<yt data-yt='abc' width='400' height='300'></yt>");
  assert.match(shown, /^<iframe data-yt="abc" width="400" height="300" style="width:400px;aspect-ratio:400\/300" class="markdown-embed-video"/);
  assert.match(render("<yt data-yt='abc' width='9999' height='1'></yt>"), / width="1024" height="60" style="width:1024px;aspect-ratio:1024\/60"/);
  assert.doesNotMatch(render("<yt data-yt='abc' width='400'></yt>"), /width|style/);
});

test('an embed with another style or an address of its own is not shown', () => {
  const embed = (attributes) => `<iframe data-yt="abc" src="https://www.youtube.com/embed/abc?autoplay=1" ${attributes}></iframe>`;
  assert.match(render(embed('')), /^<iframe/);
  for (const attributes of ['style="position:fixed"', 'width="400" height="300" style="width:9000px"', 'width="400" height="300"']) assert.doesNotMatch(render(embed(attributes)), /<iframe/);
});

test('a video in front of a text that was written in Markdown leaves its format alone', () => {
  const video = { site: 'yt', id: 'abc', size: null };
  const text = '**bold**\n\n# Title';
  const announcement = joinAnnouncement({ video, text });
  const [shownVideo, ...shownText] = render(announcement).split('</iframe>');
  assert.match(shownVideo, /^<iframe data-yt="abc"/);
  assert.equal(shownText.join('').trim(), render(text));
  assert.equal(joinAnnouncement(splitAnnouncement(announcement)), announcement);
});

test('a title becomes the tooltip of the App, and a text cannot ask for one itself', () => {
  assert.equal(render('![image](https://ricecall.com/a.png "tip")'), '<p><img src="https://ricecall.com/a.png" alt="image" data-tooltip="tip"/></p>');
  assert.equal(render('<span data-tooltip="tip">text</span>'), '<p><span>text</span></p>');
  assert.equal(render('<span title="tip" data-tooltip="other">text</span>'), '<p><span data-tooltip="tip">text</span></p>');
});
