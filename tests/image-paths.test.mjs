import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';

const PUBLIC = fileURLToPath(new URL('../public/', import.meta.url));

test('the default avatars are there under every name that a stored address uses', () => {
  // Up to 0.5.1 the App stored the path of the default picture with a new server: .webp up to 0.3.19, .svg from 0.3.20.
  // The database still holds those paths, so all four files stay until they are cleared from it.
  for (const name of ['serverAvatar.svg', 'serverAvatar.webp', 'userAvatar.svg', 'userAvatar.webp']) assert.ok(existsSync(`${PUBLIC}default/${name}`), `default/${name}`);
});
