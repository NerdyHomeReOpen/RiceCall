import assert from 'node:assert/strict';
import { test } from 'node:test';

import { openBox } from './editor-stubs.mjs';

const RULE = '.a{color:red;font-size:24px}';

const STYLED = {
  'a style sheet': [`<style>${RULE}</style><p class="a">A</p>`, '<p class="a">A</p>'],
  'a style sheet with attributes': [
    `<html><head><style type="text/css" media="all">\n${RULE}\n</style></head><body><p class="a">A</p></body></html>`,
    '<html><head></head><body><p class="a">A</p></body></html>',
  ],
  'capital letters': [`<HTML><HEAD><STYLE TYPE="text/css">${RULE}</STYLE></HEAD><BODY><P CLASS="a">A</P></BODY></HTML>`, '<HTML><HEAD></HEAD><BODY><P CLASS="a">A</P></BODY></HTML>'],
  'several style sheets': [`<style>${RULE}</style><p class="a">A</p><style>p{color:blue}</style><p>B</p>`, '<p class="a">A</p><p>B</p>'],
  'a style sheet in a comment, as Excel writes it': [
    `<head><style>\n<!--table\n\t{mso-displayed-decimal-separator:"\\.";}\n.xl65\n\t{color:red;font-weight:700;}\n-->\n</style></head><table><tr><td class="xl65">A</td></tr></table>`,
    '<head></head><table><tr><td class="xl65">A</td></tr></table>',
  ],
  'a space in the closing tag': [`<style>${RULE}</style ><p class="a">A</p>`, '<p class="a">A</p>'],
  // A browser reads everything behind it as part of the style sheet.
  'no closing tag': [`<p class="a">A</p><style>${RULE}<p>B</p>`, '<p class="a">A</p>'],
};

const UNSTYLED = [
  '<meta charset="utf-8"><p style="color: rgb(255, 0, 0); font-size: 16px">A<strong>B</strong></p>',
  '<p>A<br>B</p>\n<ul><li>C</li></ul>',
  '<pre><code>&lt;style&gt;p{}&lt;/style&gt;</code></pre>',
  '<styled-text style="color: red">A</styled-text>',
  '',
];

for (const name of ['announcement', 'message', 'directMessage']) {
  test(`${name}: pasted text comes without the style sheets around it`, async (t) => {
    const box = await openBox(t, name);
    for (const [what, [html, expected]] of Object.entries(STYLED)) assert.equal(box.pastedHtml(html), expected, what);
  });

  test(`${name}: pasted content without a style sheet does not change`, async (t) => {
    const box = await openBox(t, name);
    for (const html of UNSTYLED) assert.equal(box.pastedHtml(html), html);
  });
}
