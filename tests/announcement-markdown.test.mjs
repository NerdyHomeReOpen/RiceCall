import assert from 'node:assert/strict';
import { test } from 'node:test';

import { HTML_CASES, PLAIN_TEXT_CASES } from './announcement-markdown-cases.mjs';

const { getAnnouncementPlainText, renderAnnouncementHtml } = await import('@/shared/announcement-markdown');

for (const { name, markdown, includes = [], excludes = [] } of HTML_CASES) {
  test(name, () => {
    const html = renderAnnouncementHtml(markdown, 'zh-TW');
    for (const part of includes) assert.ok(html.includes(part), `expected ${part} in ${html}`);
    for (const part of excludes) assert.ok(!html.includes(part), `unexpected ${part} in ${html}`);
  });
}

for (const { name, markdown, text } of PLAIN_TEXT_CASES) {
  test(`plain text: ${name}`, () => {
    assert.equal(getAnnouncementPlainText(markdown, 'zh-TW'), text);
  });
}
