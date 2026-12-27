import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';

const SOURCE = fileURLToPath(new URL('../src/', import.meta.url));
const PUBLIC = fileURLToPath(new URL('../public/', import.meta.url));

// A path from the root of the site, as in url('/…'), src="/…" and '/…'. One put together at run time (`/im/${name}.png`) matches as it is written, so it fails too.
const PATH_PATTERN = /(?<=['"`(])\/(?!\/)[^'"`()\s]*\.(?:svg|png|jpe?g|webp|gif|ico|mp3|wav)\b/gi;

const list = (directory) => readdirSync(directory, { recursive: true }).map((file) => file.replaceAll('\\', '/'));

test('every picture and sound the App names is in public, in the same case', () => {
  // Names as the disk spells them: macOS and Windows would also open a path in the wrong case, Linux and the web host would not.
  const files = new Set(list(PUBLIC).map((file) => `/${file}`));

  const sources = list(SOURCE).filter((file) => /\.(?:tsx?|css)$/.test(file));
  const paths = sources.flatMap((file) => (readFileSync(SOURCE + file, 'utf8').match(PATH_PATTERN) ?? []).map((path) => ({ file, path })));
  assert.ok(paths.length > 300, `only ${paths.length} paths found`);

  assert.deepEqual(
    paths.filter(({ path }) => !files.has(path)).map(({ file, path }) => `${file}: ${path}`),
    [],
  );
});

test('the default avatars are there under every name that a stored address uses', () => {
  // Up to 0.5.1 the App stored the path of the default picture with a new server: .webp up to 0.3.19, .svg from 0.3.20.
  // The database still holds those paths, so all four files stay until they are cleared from it.
  const files = list(PUBLIC);

  for (const name of ['serverAvatar.svg', 'serverAvatar.webp', 'userAvatar.svg', 'userAvatar.webp']) assert.ok(files.includes(`default/${name}`), `default/${name}`);
});
