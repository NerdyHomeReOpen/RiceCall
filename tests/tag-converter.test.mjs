import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseFragment, serialize } from 'parse5';

const { escapeHtml, fromTags, toTags } = await import('@/utils/tag-converter');
const attribute = (html, name) => parseFragment(html).childNodes[0].attrs.find((attr) => attr.name === name)?.value;

test('escapeHtml escapes markup, also at the start of a line', () => {
  assert.equal(escapeHtml('<b>&</b>'), '&lt;b&gt;&amp;&lt;/b&gt;');
  assert.equal(escapeHtml('> a\n> b'), '&gt; a\n&gt; b');
});

test('unknown emoji codes are left as typed', () => {
  assert.equal(fromTags('see :not-an-emoji: here'), 'see :not-an-emoji: here');
});

test('a user tag survives the editor round trip with its level and gender', () => {
  const tag = "<tag data-tag='Alice-5-female'></tag>";
  const html = fromTags(tag);
  assert.match(html, /permission-female permission-lv-5/);
  assert.equal(toTags(html), tag);
});

test('a user tag without level or gender falls back to the defaults', () => {
  assert.equal(toTags(fromTags("<tag data-tag='Bob'></tag>")), "<tag data-tag='Bob-2-male'></tag>");
});

test('embedded videos convert to tags and back', () => {
  for (const tag of ["<yt data-yt='abc123'></yt>", "<tw data-tw='somechannel'></tw>", "<kick data-kick='someone'></kick>"]) {
    assert.equal(toTags(fromTags(tag)), tag);
  }
});

test('empty paragraphs from the editor are dropped', () => {
  assert.equal(toTags('<p>hi</p><p></p>'), '<p>hi</p>');
});

test('an embed id has only the characters the editor accepts', () => {
  for (const tag of ["<yt data-yt='abc/def'></yt>", "<tw data-tw='a b'></tw>", "<kick data-kick='a?b=c'></kick>"]) assert.equal(fromTags(tag), '');
});

test('a user name is inserted as text', () => {
  const html = fromTags('<tag data-tag="a<b>c-2-male"></tag>');
  assert.ok(html.startsWith("<span data-name='a&lt;b&gt;c'>"), html);
  assert.ok(html.includes("<span class='markdown-user-name'>a&lt;b&gt;c</span>"), html);
});

test('a user name that is escaped already is not escaped again', () => {
  assert.ok(fromTags('<tag data-tag="a&amp;b-2-male"></tag>').includes('>a&amp;b</span>'));
});

test('a user name stays the same on the way to an editor and back', () => {
  for (const name of ["it's", 'say "hi"', 'a<b>c', 'R&D', 'a-b-5-male', '&amp;', '-->', ':1:', '*a* _b_ `c` [d](e) \\', "<yt data-yt='abc123'></yt>", "</span></span><i title='x'>"]) {
    for (const quote of ['"', "'"]) {
      const value = escapeHtml(name).replaceAll(quote, quote === '"' ? '&quot;' : '&#39;');
      const shown = fromTags(`<tag data-tag=${quote}${value}-5-female${quote}></tag>`);
      assert.equal(attribute(shown, 'data-name'), name);
      assert.match(shown, /permission-female permission-lv-5/);

      // An editor writes the same tree with quotes and escapes of its own.
      for (const html of [shown, serialize(parseFragment(shown))]) assert.equal(attribute(toTags(html), 'data-tag'), `${name}-5-female`);

      assert.equal(toTags(fromTags(toTags(shown))), toTags(shown));
    }
  }
});
