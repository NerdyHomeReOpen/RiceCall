import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';

const REPOSITORY = fileURLToPath(new URL('..', import.meta.url));
const SCRIPT = join(REPOSITORY, 'scripts/check-pictures.cjs');
const run = (directory) => spawnSync(process.execPath, [SCRIPT], { cwd: directory, encoding: 'utf8' });

// A small App in which every picture has its place: named by a screen, a style or a script, or listed with a reason.
const APP = {
  'src/globals.css': "a { background: url('/ctrl/shadow.png'), url(/plain.png); }",
  'src/components/Avatar.tsx': `const a = "bg-[url('/im/chat.png')]"; const b = '/photo.webp'; new Audio('/sounds/join.mp3'); fetch('https://cdn.example/far.png');`,
  'scripts/cut.cjs': "cut('ctrl/bar.png');",
  'scripts/unused-pictures.json': { 'vip.png': 'VIP is not built yet' },
  'electron-builder.json': { win: { icon: './resources/icon.ico' }, linux: { icon: 'public/linux.png', desktop: '/usr/share/icons/app.png' } },
  'public/guide.html': '<img src="/guide.gif">',
  'public/cfg.xml': '',
  ...Object.fromEntries(['ctrl/shadow.png', 'plain.png', 'im/chat.png', 'photo.webp', 'sounds/join.mp3', 'ctrl/bar.png', 'vip.png', 'linux.png', 'guide.gif'].map((file) => [`public/${file}`, ''])),
};

function check(t, changes = {}) {
  const directory = mkdtempSync(join(tmpdir(), 'unused-pictures-'));
  t.after(() => rmSync(directory, { recursive: true, force: true }));

  for (const [file, content] of Object.entries({ ...APP, ...changes })) {
    if (content === null) continue;
    mkdirSync(dirname(join(directory, file)), { recursive: true });
    writeFileSync(join(directory, file), typeof content === 'string' ? content : JSON.stringify(content));
  }

  const { status, stderr } = run(directory);

  return {
    isPassed: status === 0,
    problems: stderr
      .split('\n')
      .filter((line) => line.startsWith('  '))
      .map((line) => line.trim()),
  };
}

// This is where `yarn verify` checks the App itself; `yarn check-pictures` does the same alone.
test('every picture of the App is used or listed, and every one it names is there', () => {
  const { status, stderr } = run(REPOSITORY);
  assert.equal(stderr, '');
  assert.equal(status, 0);
});

test('an App in which every picture is used or listed passes', (t) => {
  assert.deepEqual(check(t), { isPassed: true, problems: [] });
});

const FAILURES = {
  'a picture that nothing uses': [{ 'public/old.png': '' }, ['old.png']],
  'a picture of which only another one with the same name is used': [{ 'public/shadow.png': '' }, ['shadow.png']],
  'a listed picture that is used by now': [{ 'src/vip.ts': "const a = '/vip.png';" }, ['vip.png']],
  'a listed picture that is not there': [{ 'public/vip.png': null }, ['vip.png']],
  'a listed picture without a reason': [{ 'scripts/unused-pictures.json': { 'vip.png': ' ' } }, ['vip.png']],
  'a path to a picture that is not there': [{ 'src/a.tsx': "const a = '/gone.png';" }, ['src/a.tsx: /gone.png']],
  'a path to a sound that is not there': [{ 'src/a.tsx': "new Audio('/sounds/gone.mp3');" }, ['src/a.tsx: /sounds/gone.mp3']],
  'a path in another case, which only some systems would open': [{ 'src/a.tsx': "const a = '/Photo.webp';" }, ['src/a.tsx: /Photo.webp']],
  'a path put together at run time': [{ 'src/a.tsx': 'const a = `/im/${name}.png`;' }, ['src/a.tsx: /im/${name}.png']],
  'a script that names a picture that is not there': [{ 'scripts/b.cjs': "cut('ctrl/gone.png');" }, ['scripts/b.cjs: ctrl/gone.png']],
};

for (const [name, [changes, problems]] of Object.entries(FAILURES)) {
  test(`${name} fails`, (t) => assert.deepEqual(check(t, changes), { isPassed: false, problems }));
}
