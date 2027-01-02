import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import ReactMarkdown from 'react-markdown';

import { bundle } from './bundle.mjs';

const { EMOJIS, FONT_LIST } = await import('@/constants');
const { REHYPE_PLUGINS } = await import('@/utils/markdown-allowlist');
const { fromTags } = await import('@/utils/tag-converter');
const { joinAnnouncement, splitAnnouncement } = await import('@/utils/announcement-video');

// React puts a preload link for every image in front of the content.
const render = (markdown) => renderToStaticMarkup(createElement(ReactMarkdown, { rehypePlugins: REHYPE_PLUGINS }, fromTags(markdown))).replace(/^(<link rel="preload"[^>]*>)+/, '');

test('the message component shows only what is allowed, also when DOMPurify lets something through', async () => {
  const COMPONENT = 'components/features/markdown-content/index.tsx';

  const load = await bundle([COMPONENT], {
    'dompurify': 'export default { sanitize: (html) => html };',
    'highlight.js/styles/github.css': 'export {};',
    '@/components/features/action-link': 'export default () => null;',
    '@/providers/ImageViewer': 'export const useImageViewer = () => ({ selectImage: () => {} });',
  });

  const markdownText = '<p onclick="alert()">a</p><script>b</script><form>c</form>';
  const shown = renderToStaticMarkup(createElement(load()[COMPONENT].default, { markdownText }));
  assert.match(shown, /<p[^>]*>a<\/p>/);
  assert.doesNotMatch(shown, /onclick|<script|<form/);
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
  assert.match(render('<table><tbody><tr><td style="color:red">1</td></tr></tbody></table>'), /^<table><tbody><tr><td style="color:red">1<\/td>/);
  const [{ code, path }] = EMOJIS;
  assert.equal(render(`hi :${code}:`), `<p>hi <img data-emoji="${code}" loading="lazy" class="markdown-emoji" alt=":${code}:" src="${path}"/></p>`);
});

test('a line through text stays, together with other formats', () => {
  assert.equal(render('<s>a <strong>b</strong></s>'), '<p><s>a <strong>b</strong></s></p>');
  assert.equal(render('<span style="color:red"><s>text</s></span>'), '<p><span style="color:red"><s>text</s></span></p>');
});

test('only a list with numbers starts at a number, and only at a whole one', () => {
  for (const start of ['5', '0', '-3']) assert.equal(render(`<ol start="${start}"><li>text</li></ol>`), `<ol start="${start}"><li>text</li></ol>`);
  for (const start of ['', '2.5', '5px', 'five']) assert.equal(render(`<ol start="${start}"><li>text</li></ol>`), '<ol><li>text</li></ol>', start);
  assert.equal(render('<ul start="5"><li start="5">text</li></ul>'), '<ul><li>text</li></ul>');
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

test('an embed that asks for more than the App gives is not shown', () => {
  const embed = (allow) => `<iframe data-yt="abc" src="https://www.youtube.com/embed/abc?autoplay=1" allow="${allow}"></iframe>`;
  const [, given] = render('<yt data-yt="abc"></yt>').match(/allow="([^"]+)"/);
  assert.match(render(embed(given)), /^<iframe/);
  for (const allow of ['microphone', 'camera *', `${given}; microphone`, '']) assert.doesNotMatch(render(embed(allow)), /<iframe/, allow);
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

const styleOf = (style, element = 'span') =>
  render(`<${element} style='${style}'>text</${element}>`)
    .match(/ style="([^"]*)"/)?.[1]
    .replaceAll('&quot;', '"') ?? null;

test('the styles of the editors stay as they are', () => {
  const sizes = Array.from({ length: 17 }, (_, index) => `font-size:${index + 8}px`);
  const fonts = FONT_LIST.map(({ value }) => `font-family:${value}`);
  for (const style of [...sizes, 'font-size:19.2px', ...fonts, 'color:#f00', 'color:#ff0000', 'color:windowtext']) assert.equal(styleOf(style), style);
  for (const color of ['rgb(255, 0, 0)', 'rgba(51, 153, 51, 0.5)', 'hsl(120 50% 40% / 0.5)', 'oklch(0.6 0.2 30)']) assert.equal(styleOf(`color: ${color};`), `color:${color}`);
  for (const align of ['left', 'center', 'right', 'justify']) assert.equal(styleOf(`text-align: ${align};`, 'p'), `text-align:${align}`);
  assert.equal(styleOf('color: rgb(1, 2, 3); font-family: Arial, "Helvetica Neue"; font-size: 14px;'), 'color:rgb(1, 2, 3);font-family:Arial, "Helvetica Neue";font-size:14px');
});

test('a pasted text keeps its size in other units, and the names of sizes', () => {
  for (const [size, shown] of Object.entries({ '9pt': '12px', '12.0pt': '16px', '1rem': '12px', '1.5rem': '18px', '14PX': '14px' })) assert.equal(styleOf(`font-size:${size}`), `font-size:${shown}`);
  for (const name of ['xx-small', 'x-small', 'small', 'medium', 'large', 'x-large']) assert.equal(styleOf(`font-size:${name}`), `font-size:${name}`);
  const page = readFileSync(new URL('../src/globals.css', import.meta.url), 'utf8').match(/\n {2}html,\n {2}body \{([^}]*)/)[1];
  assert.match(page, /text-\[12px\]/, 'a rem is 12px');
});

test('a font size is as large as one of the editors can be', () => {
  for (const size of ['24.5px', '1000px', '99999999999999999999999px', '20pt', '3rem', 'xx-large', 'xxx-large']) assert.equal(styleOf(`font-size:${size}`), 'font-size:24px', size);
  for (const size of ['0px', '7.9px', '.5px', '1pt', '0.5rem']) assert.equal(styleOf(`font-size:${size}`), 'font-size:8px', size);
});

test('other styles and other values are left out', () => {
  for (const style of ['margin:8px', 'width:50px', 'display:none', 'line-height:3', 'background-color:red', 'font:14px Arial', '--name:red', 'color']) assert.equal(styleOf(style), null, style);

  for (const color of ['var(--text)', 'url(a.png)', 'rgb(var(--text))', 'color-mix(in srgb, red, blue)', 'red url(a.png)', 'red !important', '#12'])
    assert.equal(styleOf(`color:${color}`), null, color);

  for (const size of ['calc(1px + 1px)', 'var(--size)', '-5px', '5', '1e3px', '2em', '90%', '100vw', 'larger', 'smaller']) assert.equal(styleOf(`font-size:${size}`), null, size);
  for (const font of ['var(--font)', 'url(a.png)', '"Arial', 'Arial,']) assert.equal(styleOf(`font-family:${font}`), null, font);
  for (const align of ['var(--align)', '-webkit-center']) assert.equal(styleOf(`text-align:${align}`), null, align);
  assert.equal(styleOf('margin:8px;color:red;width:50px'), 'color:red');
});

test('only the classes that the App writes stay', () => {
  assert.equal(render('<p class="row markdown-content">text</p>'), '<p>text</p>');
  assert.equal(render('<span class="button markdown-user-name">text</span>'), '<p><span class="markdown-user-name">text</span></p>');
  assert.equal(render('<pre><code class="wide language-js">1</code></pre>'), '<pre><code class="hljs language-js"><span class="hljs-number">1</span></code></pre>');
});

test('code keeps all classes of its colours', () => {
  const html = render('```js\nclass A extends B {\n  run(a) { return this.x(`${a}`); }\n}\n```');

  for (const name of ['hljs-title class_', 'hljs-title class_ inherited__', 'hljs-title function_', 'hljs-variable language_', 'hljs-subst'])
    assert.ok(html.includes(`class="${name}"`), `${name} in ${html}`);
});

test('an element has no id, and no data that the App does not use', () => {
  assert.equal(render('<span id="a" data-other="b" aria-label="c">text</span>'), '<p><span>text</span></p>');

  assert.equal(
    render('<img src="https://ricecall.com/a.png" data-image="https://ricecall.com/a.png" alt="a.png">'),
    '<img src="https://ricecall.com/a.png" data-image="https://ricecall.com/a.png" alt="a.png"/>',
  );
});

test('a picture keeps its shape at any width, and only a video has a height', () => {
  assert.equal(render('<img src="https://ricecall.com/a.png" width="100" height="50">'), '<img src="https://ricecall.com/a.png" width="100"/>');
  for (const element of ['hr', 'p', 'pre']) assert.equal(render(`<${element} width="100" height="50">`).includes('"'), false, element);
  assert.match(render('<table width="100"><tbody><tr><td width="100" height="50">1</td></tr></tbody></table>'), /^<table><tbody><tr><td>1<\/td>/);
});
