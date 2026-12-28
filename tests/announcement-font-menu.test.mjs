import assert from 'node:assert/strict';
import { test } from 'node:test';

import { openBox } from './editor-stubs.mjs';

const SYSTEM_FONTS = '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, "Noto Sans TC", "Microsoft JhengHei", "Heiti TC", "LiHei Pro", sans-serif';

async function openFonts(t) {
  const box = await openBox(t, 'serverAnnouncement', '<p>text</p>');
  const menu = () => box.field('font-family');

  return {
    ...box,
    names: () => menu().options.map((option) => option.ownText),
    values: () => menu().options.map((option) => option.value),
    tooltip: () => menu().parentNode.attributes['data-tooltip'],
  };
}

test('the first font is the default one under its translated name, and the others keep their own names', async (t) => {
  const box = await openFonts(t);
  assert.deepEqual(box.names().slice(0, 3), ['default-font', 'Arial', 'Verdana']);
  assert.equal(box.values()[0], SYSTEM_FONTS);
  assert.ok(box.names().every(Boolean));
  assert.equal(box.tooltip(), 'default-font', 'for a text without a font');
});

test('the default font is saved with the same value as before it was translated', async (t) => {
  const box = await openFonts(t);
  await box.commands((editor) => editor.commands.selectAll());
  await box.choose('font-family', SYSTEM_FONTS);
  assert.ok((await box.saved()).includes(`font-family: ${SYSTEM_FONTS.replaceAll('"', '&quot;')}`));
  assert.equal(box.tooltip(), 'default-font');
});
