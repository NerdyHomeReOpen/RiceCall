// A picture in an announcement is the same after it was saved and opened in the editor again.
import assert from 'node:assert/strict';
import { test } from 'node:test';

const { ImageNode } = await import('@/extensions/image-node');

for (const picture of [
  { src: 'https://ricecall.com/a.png', alt: 'The new badge' },
  { src: 'https://ricecall.com/a.png', alt: null },
]) {
  test(`with ${picture.alt ? 'a text' : 'no text'} for those who cannot see it`, () => {
    const [name, attributes] = ImageNode.config.renderHTML({ node: { attrs: picture } });
    const element = { dataset: { image: attributes['data-image'] }, getAttribute: (key) => attributes[key] ?? null };
    const [rule] = ImageNode.config.parseHTML();
    assert.deepEqual([name, rule.getAttrs(element)], ['img', picture]);
  });
}
