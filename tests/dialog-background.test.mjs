import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { test } from 'node:test';

const popups = ['src/components/views/popups/change-theme/index.tsx', 'src/components/views/popups/server-app/index.tsx'];

test('the dialog backgrounds point at files in public', () => {
  for (const popup of popups) {
    const source = readFileSync(new URL(`../${popup}`, import.meta.url), 'utf8');
    const urls = [...source.matchAll(/bg-\[url\('([^']+)'\)\]/g)].map(([, url]) => url);
    assert.ok(urls.length > 0, `${popup} has a background image`);
    for (const url of urls) {
      assert.ok(existsSync(new URL(`../public${url}`, import.meta.url)), `${popup}: ${url} is in public`);
    }
  }
});
