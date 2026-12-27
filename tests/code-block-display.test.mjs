import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { test } from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import ReactMarkdown from 'react-markdown';

// The contents below are already what DOMPurify returns, and it needs a browser.
const STUBS = {
  'dompurify': 'export default { sanitize: (html) => html };',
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

const { default: MarkdownContent } = await import('@/components/features/markdown-content');
const { REHYPE_PLUGINS } = await import('@/utils/markdown-allowlist');

// The component also passes the parsed node to each element.
const show = (markdownText) => renderToStaticMarkup(createElement(MarkdownContent, { markdownText })).replace(/^<div[^>]*>|<\/div>$| node="\[object Object\]"/g, '');

// A line break between two blocks is not shown.
const showBlocks = (html) => show(html).replace(/>\n<(?=pre)/g, '><');

const CODES = {
  'one blank line': 'a\n\nb',
  'several blank lines': 'a\n\n\n\nb\n\nc',
  'a line of spaces': 'a\n  \t\nb',
  'blank lines at both ends': '\n\na\n\n',
  'lines that look like Markdown': '# a\n\n- b\n\n    c\n\n&gt; d\n\n```\n\n*e*',
  'characters that are written as entities': '&lt;div&gt;\n\n&amp;amp; a &lt; b\n\n&lt;/div&gt;',
};

const PLACES = {
  'alone': (block) => block,
  'after a text': (block) => `<p>x</p>${block}`,
  'before a text': (block) => `${block}<p>y</p>`,
  'between two texts': (block) => `<p>x</p>${block}<p>y</p>`,
  'after another block': (block) => `${block}${block}<p>y</p>`,
  'after a text for the second time': (block) => `<p>x</p>${block}<p>y</p>${block}`,
  'in a quote': (block) => `<blockquote><p>x</p>${block}</blockquote><p>y</p>`,
  'in a list item': (block) => `<ul><li>x${block}</li><li>y</li></ul>`,
};

for (const [place, put] of Object.entries(PLACES)) {
  test(`a code block ${place} stays in one piece`, () => {
    for (const [name, code] of Object.entries(CODES)) {
      const html = put(`<pre><code>${code}</code></pre>`);
      assert.equal(showBlocks(html).replace('x\n<pre>', 'x<pre>'), html, name);
    }
  });
}

test('a code block in an announcement with line breaks between its elements stays in one piece', () => {
  assert.equal(show('<p>x</p>\n<pre><code>a\n\nb</code></pre>\n<p>y</p>'), '<p>x</p>\n<pre><code>a\n\nb</code></pre>\n<p>y</p>');
  assert.match(show('<blockquote>\n    <pre><code>a\n\nb</code></pre>\n</blockquote>'), /^<blockquote>\s*<pre><code>a\n\nb<\/code><\/pre>\s*<\/blockquote>$/);
});

test('code after a blank line is highlighted like the code before it', () => {
  const html = show('<p>x</p><pre><code class="language-js">const a = 1;\n\nconst b = a &lt; 2;</code></pre>');
  assert.equal(html.match(/<span class="hljs-keyword">const<\/span>/g).length, 2);
  assert.match(html, /<pre><code class="hljs language-js">[\s\S]*;\n\n[\s\S]* &lt; [\s\S]*<\/code><\/pre>$/);
});

test('everything else is shown as before', () => {
  const texts = [
    'first\n\nsecond\nline\n\n- a\n- b\n\n    code\n\n    more',
    '```js\nconst a = 1;\n\nconst b = 2;\n```\n\ntext',
    '```\n<pre><code>a\n\nb</code></pre>\n```',
    'text\n\n<pre><code>a\n\nb</code></pre>\n\ntext',
    'text `<pre><code>` text\n\ntext `</code></pre>`',
    '<p>x</p><pre><code>a\nb</code></pre><p>y</p>',
    '<p>x</p><p>a\n\nb</p>',
    '<form>a</form><pre onclick="b()"><code title="c">d</code></pre>',
  ];

  for (const text of texts) {
    assert.equal(show(text), renderToStaticMarkup(createElement(ReactMarkdown, { rehypePlugins: REHYPE_PLUGINS }, text)), text);
  }
});
