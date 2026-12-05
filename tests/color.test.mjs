import assert from 'node:assert/strict';
import { test } from 'node:test';

const { addRecentColor, toHexString } = await import('@/utils/color');

test('a picked colour goes to the front of the recent colours', () => {
  assert.deepEqual(addRecentColor(['#000000', '#ffffff'], '#ff0000'), ['#ff0000', '#000000', '#ffffff']);
});

test('picking a recent colour again moves it to the front instead of repeating it', () => {
  assert.deepEqual(addRecentColor(['#000000', '#ff0000', '#ffffff'], '#FF0000'), ['#ff0000', '#000000', '#ffffff']);
});

test('the recent colours keep only the newest eight', () => {
  const colors = ['#000001', '#000002', '#000003', '#000004', '#000005', '#000006', '#000007', '#000008'];
  assert.deepEqual(addRecentColor(colors, '#ff0000'), ['#ff0000', ...colors.slice(0, 7)]);
});

test('toHexString writes two lowercase digits per channel', () => {
  assert.equal(toHexString({ r: 255, g: 0, b: 10 }), '#ff000a');
});
