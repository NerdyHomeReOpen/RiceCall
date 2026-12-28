import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { test } from 'node:test';
import { parseFragment } from 'parse5';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

const noop = () => {};

const STUBS = {
  'dompurify': `export { default } from "${import.meta.resolve('./dompurify-stub.mjs')}";`,
  '@/components/features/action-link': 'export default () => null;',
  '@/providers/ImageViewer': 'export const useImageViewer = () => ({ selectImage: () => {} });',
};

registerHooks({
  resolve: (specifier, context, nextResolve) => (STUBS[specifier] ? { url: `stub:${specifier}`, format: 'module', shortCircuit: true } : nextResolve(specifier, context)),
  load: (url, context, nextLoad) => {
    if (url.startsWith('stub:')) return { format: 'module', source: STUBS[url.slice('stub:'.length)], shortCircuit: true };
    if (url.endsWith('.css')) return { format: 'module', source: '', shortCircuit: true };
    return nextLoad(url, context);
  },
});

globalThis.window ??= {};
Object.assign(window, { electronLog: { info: noop, warn: noop, error: noop }, location: { hostname: 'app.example' } });

const { default: MarkdownContent } = await import('@/components/features/markdown-content');
const { default: Dialog } = await import('@/components/views/popups/dialog');
const { escapeHtml } = await import('@/utils/tag-converter');

const elements = (html) => {
  const found = [];

  const visit = (node) => {
    if (node.tagName) found.push(node);
    node.childNodes?.forEach(visit);
  };

  visit(parseFragment(html));
  return found;
};

const attribute = (node, name) => node.attrs.find((attr) => attr.name === name)?.value;
const textOf = (node) => node.value ?? node.childNodes?.map(textOf).join('') ?? '';

// The component also passes the parsed node to each element.
const render = (component, props) => renderToStaticMarkup(createElement(component, props)).replaceAll(' node="[object Object]"', '');

const show = (markdownText) => render(MarkdownContent, { markdownText });
const showInDialog = (data) => render(Dialog, { id: 'dialog', iconType: 'ALERT', ...data }).match(/<div class="dialog-message">(.*?)<\/div><\/div>/s)[1];

const NAMES = [
  'Somebody',
  "it's",
  'say "hi" now',
  'a<b>c',
  'R&D',
  'a:b',
  'a-b-5-male',
  '> a',
  'a-->b',
  '[a]>',
  '&lt;b&gt;',
  '<img src=x title="a">',
  'a"><img src=x title=a>',
  "a' style='color:red' id='b",
  'a" style="color:red" id="b',
  '</title><b>a</b>',
  '</span></span><b>a</b>',
  "<yt data-yt='abc123'></yt>",
  '*a* **b** _c_ __d__',
  '`a`',
  '[a](https://a.example)',
  '![a](https://a.example/b.png)',
  'a\\*b\\',
  ':1:',
];

for (const name of NAMES) {
  test(`the name ${name} is shown as it is`, () => {
    // The elements are those of a name with nothing special in it.
    const parts = (shown) => elements(show(`<@${escapeHtml(shown)}-5-female> x`)).map((node) => [node.tagName, node.attrs.filter((attr) => attr.name !== 'data-name')]);

    const all = elements(show(`<@${escapeHtml(name)}-5-female> x`));
    assert.deepEqual(parts(name), parts('Somebody'));
    assert.deepEqual([textOf(all[0]), attribute(all.at(-2), 'class')], [`${name} x`, 'markdown-user-icon permission-female permission-lv-5']);
  });
}

const VIDEOS = ["<yt data-yt='abc123'></yt>", "<tw data-tw='somebody'></tw>", "<kick data-kick='somebody'></kick>"];
const FRAME = "<iframe data-yt='abc123' class='markdown-embed-video' src='https://www.youtube.com/embed/abc123?autoplay=1'></iframe>";
const tagNames = (html) => elements(html).map((node) => node.tagName);

test('an emoji in a dialog has its code as the text that stands for it', () => {
  const [picture] = elements(showInDialog({ text: 'a :1: b' })).filter((node) => node.tagName === 'img');
  assert.deepEqual([attribute(picture, 'src'), attribute(picture, 'alt')], ['/smiles/1.gif', ':1:']);
});

test('a dialog shows a user, a time, lines and bold text', () => {
  const html = showInDialog({ text: '<@Some One-5-female> **a**\n\n<t:1767200400:R><br>b' });
  assert.match(html, /<span class="markdown-user-icon permission-female permission-lv-5"><\/span><span class="markdown-user-name">Some One<\/span>/);
  assert.ok(html.includes(new Date(1767200400 * 1000).toLocaleString()), html);
  assert.deepEqual([tagNames(html).filter((name) => name === 'p').length, tagNames(html).includes('strong'), tagNames(html).includes('br')], [2, true, true]);
});

test('a dialog shows no video, whatever a name in it says', () => {
  for (const name of [...VIDEOS, FRAME]) {
    for (const data of [{ text: `Delete "${name}"?` }, { message: 'Delete "{{name}}"?', parameter: { name } }, { error: new Error(name) }]) {
      const html = showInDialog(data);
      assert.ok(!/<iframe|embed/.test(html), html);
    }
  }
});

test('a message and an announcement show a video', () => {
  for (const video of VIDEOS) assert.ok(tagNames(show(`a ${video}`)).includes('iframe'), video);
  assert.ok(!tagNames(show(FRAME)).includes('iframe'));
});
