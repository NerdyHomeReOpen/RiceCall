import assert from 'node:assert/strict';
import { test } from 'node:test';

const { isSearchMatch } = await import('@/utils/search');

test('a search finds a part of any of the texts, in capital letters or not', () => {
  assert.equal(isSearchMatch(['Ann Lee', 'Boss'], 'n l'), true);
  assert.equal(isSearchMatch(['Ann Lee', 'Boss'], 'BOSS'), true);
  assert.equal(isSearchMatch(['Ann Lee', 'Boss'], 'Bob'), false);
});

test('spaces around what is searched for do not count', () => {
  assert.equal(isSearchMatch(['Ann'], ' ann '), true);
  assert.equal(isSearchMatch(['Ann Lee'], 'annlee'), false);
});

test('a text that is not there is passed over, and an empty search finds everything', () => {
  assert.equal(isSearchMatch([null, undefined, 'Ann'], 'ann'), true);
  assert.equal(isSearchMatch([null, undefined], 'ann'), false);
  for (const query of ['', '  ']) assert.equal(isSearchMatch(['Ann'], query), true);
});
