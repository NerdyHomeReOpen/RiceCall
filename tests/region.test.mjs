import assert from 'node:assert/strict';
import { test } from 'node:test';

const { getRegion } = await import('@/utils/region');

function regionOf(language) {
  Object.defineProperty(globalThis, 'navigator', { value: { language, userAgent: 'test' }, configurable: true });
  return getRegion();
}

test('the region follows the shared locale mapping', () => {
  assert.equal(regionOf('zh-TW'), 'zh-TW');
  assert.equal(regionOf('zh-HK'), 'zh-TW');
  assert.equal(regionOf('zh-SG'), 'zh-CN');
  assert.equal(regionOf('zh-Hans-CN'), 'zh-CN');
  assert.equal(regionOf('en-GB'), 'en-US');
  assert.equal(regionOf('ru-RU'), 'ru-RU');
  assert.equal(regionOf('ja'), 'zh-TW');
});
