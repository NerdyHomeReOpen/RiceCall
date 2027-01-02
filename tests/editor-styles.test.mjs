import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import ReactMarkdown from 'react-markdown';

import DOMPurify from './dompurify-stub.mjs';
import { openBox } from './editor-stubs.mjs';

const { EMOJIS, FONT_LIST, TEXT_SIZES } = await import('@/constants');
const { REHYPE_PLUGINS, SANITIZE_OPTIONS } = await import('@/utils/markdown-allowlist');
const { fromTags } = await import('@/utils/tag-converter');
const CODE = '// note\nclass A extends B {\n  run(a) {\n    return this.x(`${a}`);\n  }\n}';
const PICTURE = { src: 'https://ricecall.com/a.png', alt: 'a.png' };
const write = (editor, text) => editor.view.dispatch(editor.state.tr.insertText(text));

// What can be written with the buttons, the menus and the shortcuts of an editor.
const CONTENTS = {
  'font sizes': (editor) => {
    for (const size of TEXT_SIZES) {
      editor.commands.setFontSize(`${size}px`);
      write(editor, 'text ');
    }
  },
  'fonts': (editor) => {
    for (const { value } of FONT_LIST) {
      editor.commands.setFontFamily(value);
      write(editor, 'text ');
    }
  },
  'colours': (editor) => {
    for (const color of ['#ff0000', '#00aa55', 'rgb(1, 2, 200)']) {
      editor.commands.setColor(color);
      write(editor, 'text ');
    }
  },
  'a colour, a font and a size together': (editor) => {
    editor.chain().setColor('#ff0000').setFontFamily(FONT_LIST[0].value).setFontSize('24px').run();
    write(editor, 'text');
  },
  'text on the left': (editor) => editor.chain().insertContent('text').setTextAlign('left').run(),
  'text in the middle': (editor) => editor.chain().insertContent('text').setTextAlign('center').run(),
  'text on the right': (editor) => editor.chain().insertContent('text').setTextAlign('right').run(),
  'a title in the middle': (editor) => editor.chain().insertContent('text').setHeading({ level: 2 }).setTextAlign('center').run(),
  'a list': (editor) => editor.chain().insertContent('text').toggleBulletList().run(),
  'a list with numbers': (editor) => editor.chain().insertContent('text').toggleOrderedList().run(),
  'a list with numbers from 5': (editor) => editor.chain().insertContent('text').toggleOrderedList().updateAttributes('orderedList', { start: 5 }).run(),
  'struck text': (editor) => {
    editor.commands.toggleStrike();
    write(editor, 'text ');
    editor.chain().setColor('#ff0000').setFontSize('24px').toggleBold().run();
    write(editor, 'text');
  },
  'code with colours': (editor) => {
    editor.commands.setCodeBlock({ language: 'js' });
    write(editor, CODE);
  },
  'an emoji': (editor) => editor.chain().insertContent('text').insertEmoji({ code: EMOJIS[0].code }).run(),
};

// The boxes for messages send pictures as files.
const ANNOUNCEMENT_CONTENTS = { ...CONTENTS, 'a picture': (editor) => editor.chain().insertContent('text').insertImage(PICTURE).run() };

// What the editor has to write for these, so that a command that does nothing is noticed.
const MARKUP = { 'a list with numbers from 5': '<ol start="5"', 'struck text': '<s>' };

const [rehypeRaw, rehypeHighlight] = REHYPE_PLUGINS;

const show = (content, rehypePlugins) =>
  renderToStaticMarkup(createElement(ReactMarkdown, { rehypePlugins }, fromTags(content))).replace(/style="[^"]*"/g, (style) => style.replace(/(?<=[:;]) /g, '').replace(/;"$/, '"'));

for (const name of ['announcement', 'serverAnnouncement', 'message', 'directMessage']) {
  test(`${name}: everything that its editor writes is shown as it was written`, async (t) => {
    for (const [what, fill] of Object.entries(/announcement/i.test(name) ? ANNOUNCEMENT_CONTENTS : CONTENTS)) {
      const box = await openBox(t, name);
      await box.commands(fill);
      const content = await box.saved();
      assert.ok(content, what);
      if (MARKUP[what]) assert.ok(content.includes(MARKUP[what]), what);
      assert.equal(show(DOMPurify.sanitize(content, SANITIZE_OPTIONS), REHYPE_PLUGINS), show(content, [rehypeRaw, rehypeHighlight]), what);
    }
  });
}
