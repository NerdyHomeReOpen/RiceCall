import assert from 'node:assert/strict';
import { test } from 'node:test';

import { openBox } from './editor-stubs.mjs';

const { renderAnnouncementHtml } = await import('@/shared/announcement-markdown');
const SHIFT = { shiftKey: true };
const COLOR = 'color: rgb(255, 0, 0); font-size: 16px';

// The boxes and the keys that make a line in them. The two message boxes send on Enter.
const LINE_KEYS = [
  ['announcement', 'Enter', {}],
  ['announcement', 'Shift+Enter', SHIFT],
  ['message', 'Shift+Enter', SHIFT],
  ['directMessage', 'Shift+Enter', SHIFT],
];

const BOXES = ['announcement', 'message', 'directMessage'];

// Only the elements that decide where lines and paragraphs are. The message boxes put colours around every text.
const structureOf = (html) =>
  html
    .replace(/<(?!\/?(?:p|br|ul|ol|li|h1|h2|blockquote)\b)[^>]*>/g, '')
    .replace(/<(\w+)[^>]*>/g, '<$1>')
    .replace(/\n/g, '');

// ⏎ is the key that makes a line, ⌫ and ⌦ are Backspace and Delete.
async function write(box, text, modifiers) {
  for (const part of text.split(/([⏎⌫⌦])/)) {
    if (part === '⏎') await box.press('Enter', modifiers);
    else if (part === '⌫') await box.press('Backspace');
    else if (part === '⌦') await box.press('Delete');
    else await box.type(part);
  }
}

for (const [name, key, modifiers] of LINE_KEYS) {
  const cases = {
    'A⏎B': '<p>A<br>B</p>',
    'A⏎⏎B': '<p>A</p><p>B</p>',
    'A⏎⏎⏎B': '<p>A</p><p>B</p>',
    'A⏎⏎⏎⏎⏎B⏎C': '<p>A</p><p>B<br>C</p>',
    'A⏎B⏎⏎C': '<p>A<br>B</p><p>C</p>',
    '⏎⏎A⏎⏎': '<p>A</p>',
    'A⏎': '<p>A</p>',
    'A⏎  ⏎B': '<p>A</p><p>B</p>',
    'A⏎⏎⌫B': '<p>A<br>B</p>',
    'A⏎⏎⌫⌫B': '<p>AB</p>',
    'A⏎⏎⏎⌫⌫B': '<p>A<br>B</p>',
  };

  for (const [text, html] of Object.entries(cases)) {
    test(`${name}, ${key}: ${text}`, async (t) => {
      const box = await openBox(t, name);
      await write(box, text, modifiers);
      assert.equal(structureOf(await box.saved()), html);
    });
  }

  test(`${name}, ${key}: the lines are those of the same text in an official announcement`, async (t) => {
    for (const text of ['A⏎B', 'A⏎⏎B⏎C⏎⏎⏎D', '⏎A⏎ ⏎B⏎', 'A⏎- B', 'A⏎⏎- B', 'A⏎1. B', 'A⏎2. B', 'A⏎# B', 'A⏎## B', 'A⏎> B', 'A⏎⏎# B', 'A⏎-B', 'A⏎#B', '> A⏎B⏎⏎C', '> A⏎> B⏎C', '> A⏎- B', '> A⏎# B']) {
      const box = await openBox(t, name);
      await write(box, text, modifiers);
      assert.equal(structureOf(await box.saved()), structureOf(renderAnnouncementHtml(text.replaceAll('⏎', '\n'), 'zh-TW')), text);
    }
  });
}

for (const name of BOXES) {
  const [, , modifiers] = LINE_KEYS.findLast(([box]) => box === name);

  test(`${name}: a line put between two others`, async (t) => {
    const box = await openBox(t, name);
    await write(box, 'A⏎B', modifiers);
    await box.moveBehind('A');
    await write(box, '⏎X', modifiers);
    assert.equal(structureOf(await box.saved()), '<p>A<br>X<br>B</p>');
  });

  test(`${name}: an empty line put between two others makes two paragraphs`, async (t) => {
    const box = await openBox(t, name);
    await write(box, 'A⏎B', modifiers);
    await box.moveBehind('A');
    await write(box, '⏎', modifiers);
    assert.equal(structureOf(await box.saved()), '<p>A</p><p>B</p>');
  });

  test(`${name}: every empty line can be seen while it is edited`, async (t) => {
    for (const [text, html] of Object.entries({ 'A⏎': '<p>A<br></p>', 'A⏎⏎': '<p>A</p><p></p>', 'A⏎⏎⏎': '<p>A</p><p></p><p></p>', 'A⏎⏎⏎⌫⌫': '<p>A<br></p>' })) {
      const box = await openBox(t, name);
      await write(box, text, modifiers);
      assert.equal(structureOf(box.shown()), html, text);
    }

    const box = await openBox(t, name);
    await box.paste('A\n \nB');
    assert.equal(structureOf(box.shown()), '<p>A</p><p>B</p>');
  });

  test(`${name}: a line break takes the place of the selected text`, async (t) => {
    const box = await openBox(t, name);
    await box.type('AxB');
    await box.commands((editor) => editor.commands.setTextSelection({ from: 2, to: 3 }));
    await write(box, '⏎', modifiers);
    assert.equal(structureOf(await box.saved()), '<p>A<br>B</p>');
  });

  test(`${name}: Delete at the end of a paragraph takes back one line break at a time`, async (t) => {
    const box = await openBox(t, name);
    await write(box, 'A⏎⏎B', modifiers);
    await box.moveBehind('A');
    await write(box, '⌦', modifiers);
    if (name === 'announcement') assert.equal(await box.saved(), '<p>A<br>B</p>');
    await write(box, '⌦', modifiers);
    assert.equal(structureOf(await box.saved()), '<p>AB</p>');
  });

  test(`${name}: colour and size go on after a line break, and a blank line inside them still splits`, async (t) => {
    const box = await openBox(t, name);
    await box.commands((editor) => editor.chain().setColor('rgb(255, 0, 0)').setFontSize('16px').run());
    await write(box, 'A⏎B⏎⏎C', modifiers);
    const html = await box.saved();
    if (name === 'announcement') assert.equal(html, `<p><span style="${COLOR}">A<br>B</span></p><p><span style="${COLOR}">C</span></p>`);
    assert.equal(structureOf(html), '<p>A<br>B</p><p>C</p>');
  });

  test(`${name}: a blank line that is only a line break in a colour splits too`, async (t) => {
    const box = await openBox(t, name);
    const marks = [{ type: 'textStyle', attrs: { color: 'rgb(255, 0, 0)' } }];
    const text = (value) => ({ type: 'text', text: value, marks });
    const line = { type: 'hardBreak', marks };
    await box.commands((editor) => editor.commands.setContent({ type: 'doc', content: [{ type: 'paragraph', content: [line, text('A'), line, line, text('B'), line] }] }));
    assert.equal(structureOf(await box.saved()), '<p>A</p><p>B</p>');
  });

  test(`${name}: pasted text keeps its lines and paragraphs`, async (t) => {
    const cases = { 'A\nB\n\nC': '<p>A<br>B</p><p>C</p>', 'A\r\nB\r\n\r\n\r\nC': '<p>A<br>B</p><p>C</p>', 'A\n \t\nB': '<p>A</p><p>B</p>', 'A': '<p>A</p>', '\nA\n': '<p>A</p>' };

    for (const [text, html] of Object.entries(cases)) {
      const box = await openBox(t, name);
      await box.paste(text);
      assert.equal(structureOf(await box.saved()), html, JSON.stringify(text));
    }
  });

  test(`${name}: pasted lines go into the text around them`, async (t) => {
    for (const [text, html] of Object.entries({ 'A\nB': '<p>xA<br>By</p>', 'A\n\nB': '<p>xA</p><p>By</p>', '\nA\n': '<p>x<br>A<br>y</p>' })) {
      const box = await openBox(t, name);
      await box.type('xy');
      await box.moveBehind('x');
      await box.paste(text);
      assert.equal(structureOf(await box.saved()), html, JSON.stringify(text));
    }
  });

  test(`${name}: only blank lines are nothing to save or send`, async (t) => {
    for (const text of ['⏎', '⏎⏎⏎', ' ⏎  ', '   ']) {
      const box = await openBox(t, name);
      await write(box, text, modifiers);
      assert.equal(await box.saved(), name === 'announcement' ? '' : null, JSON.stringify(text));
    }
  });

  test(`${name}: Shift+Enter makes a line in the same list item`, async (t) => {
    const box = await openBox(t, name);
    await write(box, '- A⏎B', SHIFT);
    assert.equal(structureOf(await box.saved()), '<ul><li>A<br>B</li></ul>');
  });

  test(`${name}: lists go on and end where they do in an official announcement`, async (t) => {
    for (const text of ['- A⏎- B', '1. A⏎2. B', '- A⏎- B⏎- C', '- A⏎x⏎- B', '- A⏎1. B', '1. A⏎- B', '- A⏎# B', '- A⏎> B', '- A⏎⏎B', '- A⏎- B⏎⏎C⏎D⏎⏎1. E']) {
      const box = await openBox(t, name);
      await write(box, text, SHIFT);
      assert.equal(structureOf(await box.saved()), structureOf(renderAnnouncementHtml(text.replaceAll('⏎', '\n'), 'zh-TW')), text);
    }
  });
}

test('an announcement saved again after it was opened is the same', async (t) => {
  const contents = [
    '<p>A<br>B</p><p>C</p>',
    `<p><span style="${COLOR}">A<br>B</span></p><p>C</p>`,
    '<p style="text-align: center">A<br>B</p><p>C</p>',
    '<ul><li>A</li><li>B<br>C</li></ul>',
    '<ul><li>A<ul><li>B</li></ul></li><li>C</li></ul><p>D</p>',
    '<ul><li><p>A</p><p>B</p></li><li>C</li></ul>',
    '<ol><li><p style="text-align: center">A</p></li><li>B</li></ol>',
    '<h1>T</h1><p>A</p>',
    '<blockquote><p>A<br>B</p><p>C</p></blockquote><p>D</p>',
  ];

  for (const content of contents) {
    const box = await openBox(t, 'announcement', content);
    await box.commands((editor) => editor.commands.setTextSelection(1));
    await write(box, 'x⌫');
    assert.equal(await box.saved(), content);
  }
});

test('Backspace at an empty line between two paragraphs takes only that line', async (t) => {
  const box = await openBox(t, 'announcement', '<p>A<br></p><p>B</p>');
  await box.commands((editor) => editor.commands.setTextSelection(5));
  await write(box, '⌫');
  assert.equal(await box.saved(), '<p>A<br>B</p>');
});

test('a line break inside a link is not a part of the link', async (t) => {
  const box = await openBox(t, 'announcement', '<p><a href="https://ricecall.com">AB</a></p>');
  await box.moveBehind('A');
  await write(box, '⏎x');
  assert.match(await box.saved(), /^<p><a [^>]*>A<\/a><br>x<a [^>]*>B<\/a><\/p>$/);
});

test('a marker in inline code is text', async (t) => {
  const box = await openBox(t, 'announcement');
  await write(box, 'A⏎');
  await box.commands((editor) => editor.commands.toggleCode());
  await box.type('- B');
  assert.equal(await box.saved(), '<p>A<br><code>- B</code></p>');
});

test('pasted text takes the colour of the text around it', async (t) => {
  const box = await openBox(t, 'announcement', `<p><span style="${COLOR}">xy</span></p>`);
  await box.moveBehind('x');
  await box.paste('A\nB');
  assert.equal(await box.saved(), `<p><span style="${COLOR}">xA<br>By</span></p>`);
});

test('an announcement keeps the alignment of a paragraph that a blank line splits', async (t) => {
  const box = await openBox(t, 'announcement');
  await box.commands((editor) => editor.commands.setTextAlign('center'));
  await write(box, 'A⏎⏎B');
  assert.equal(await box.saved(), '<p style="text-align: center">A</p><p style="text-align: center">B</p>');
  await box.moveBehind('A');
  await write(box, '⏎x⏎y');
  await box.moveBehind('x');
  await write(box, '⏎');
  assert.equal(await box.saved(), '<p style="text-align: center">A<br>x</p><p style="text-align: center">y</p><p style="text-align: center">B</p>');
});

test('a paragraph with only an alignment is a blank line', async (t) => {
  const box = await openBox(t, 'announcement');
  await box.commands((editor) => editor.commands.setTextAlign('center'));
  await write(box, '⏎⏎');
  assert.equal(await box.saved(), '');
});

test('Enter in an announcement still makes list items and ends headings', async (t) => {
  const cases = {
    '- A⏎B': '<ul><li>A</li><li>B</li></ul>',
    '- A⏎⏎B': '<ul><li>A</li></ul><p>B</p>',
    '1. A⏎B⏎⏎C⏎D': '<ol><li>A</li><li>B</li></ol><p>C<br>D</p>',
    '# T⏎A⏎B': '<h1>T</h1><p>A<br>B</p>',
    '> A⏎B': '<blockquote><p>A<br>B</p></blockquote>',
  };

  for (const [text, html] of Object.entries(cases)) {
    const box = await openBox(t, 'announcement');
    await write(box, text);
    assert.equal(await box.saved(), html, text);
  }
});

test('a heading takes one line, whichever line it is typed in', async (t) => {
  const box = await openBox(t, 'announcement');
  await write(box, 'A⏎B⏎C');
  await box.moveBehind('A');
  await write(box, '⏎# ');
  await box.type('T');
  assert.equal(await box.saved(), '<p>A</p><h1>T</h1><p>B<br>C</p>');
});

test('a code block starts in the line after a text, and its lines stay in it', async (t) => {
  for (const start of ['```⏎', '``` ']) {
    const box = await openBox(t, 'announcement');
    await write(box, `A⏎${start}x⏎y`);
    assert.equal(await box.saved(), '<p>A</p><pre><code>x\ny</code></pre>');
  }

  const box = await openBox(t, 'message');
  await write(box, '``` x⏎y', SHIFT);
  assert.match(await box.saved(), /^<pre><code>x\ny<\/code><\/pre>$/);
});

test('an emoji, a picture or a video can be sent without any text', async (t) => {
  for (const add of [
    (editor) => editor.commands.insertEmoji({ code: '1' }),
    (editor) => editor.commands.insertImage({ src: 'https://ricecall.com/a.png', alt: '' }),
    (editor) => editor.commands.insertContent({ type: 'yt', attrs: { embedId: 'abc' } }),
  ]) {
    const box = await openBox(t, 'message');
    await box.commands(add);
    assert.match(await box.saved(), /:1:|a\.png|abc/);
  }
});
