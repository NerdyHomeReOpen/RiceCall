// What the last version of the App can leave behind, and the size this one starts with. The desktop and the web version run the same cases.
import assert from 'node:assert/strict';
import { test } from 'node:test';

export const KEYS = ['font', 'fontSize', 'isFontSizeConverted'];

const CASES = [
  { name: 'nothing saved', stored: {}, fontSize: 12 },
  { name: 'no font and 13', stored: { font: '', fontSize: 13 }, fontSize: 12 },
  { name: 'a chosen font and 13', stored: { font: 'Arial', fontSize: 13 }, fontSize: 13 },
  { name: 'no font and another size', stored: { font: '', fontSize: 14 }, fontSize: 14 },
];

// start(t, stored) starts the App with these settings, and gives a function that reads them and one that picks a size as the settings popup does.
export function testFontSizeConversion(start) {
  for (const { name, stored, fontSize } of CASES) {
    test(`${name} starts at ${fontSize}, and a 13 that is picked later stays`, async (t) => {
      const app = await start(t, stored);
      assert.deepEqual(app.read(), { font: stored.font ?? '', fontSize, isFontSizeConverted: true });
      app.pickSize(13);
      assert.equal((await start(t, app.read())).read().fontSize, 13);
    });
  }
}
