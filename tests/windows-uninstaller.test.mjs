// Runs build-nsis/uninstaller.nsh against an imitated registry, since the uninstaller itself only runs on Windows.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const CONFIGS = ['electron-builder.json', 'electron-builder-dev.json'];
const { include } = JSON.parse(read(CONFIGS[0])).nsis;

const lines = read(include)
  .split('\n')
  .map((line) => line.trim())
  .filter((line) => line && !line.startsWith('#'));

const between = (start, end) => lines.slice(lines.indexOf(start) + 1, lines.indexOf(end, lines.indexOf(start)));
const PROTOCOL = 'Software\\Classes\\ricecall';
const COMMAND = `${PROTOCOL}\\shell\\open\\command`;
const X64 = 'C:\\Program Files\\RiceCall';
const IA32 = 'C:\\Program Files (x86)\\RiceCall';

// As Electron writes it.
const commandOf = (folder) => `"${folder}\\RiceCall.exe" "%1"`;

// The part of NSIS that the file uses. `user` started the uninstaller, and `admin` is who it goes on as.
function uninstall({ folder = X64, isUpdated = false, user = {}, admin = {} }) {
  const registry = { user: { ...user }, admin: { ...admin } };

  const run = (script, account) => {
    const variables = { $INSTDIR: folder };
    const stack = [];
    const fill = (text) => text.replaceAll('${APP_EXECUTABLE_FILENAME}', 'RiceCall.exe').replace(/\$\w+/g, (name) => variables[name] ?? name);
    const skipped = [];

    for (const line of script) {
      const [command, ...words] = line.match(/'[^']*'|"[^"]*"|\S+/g);
      const values = words.map((word) => fill(word.replace(/^(['"])(.*)\1$/, '$2')));

      if (/^\$\{ifNot\}$/i.test(command)) {
        assert.deepEqual(words, ['${isUpdated}']);
        skipped.push(isUpdated);
      } else if (/^\$\{if\}$/i.test(command)) {
        assert.equal(words[1], '==');
        skipped.push(values[0].toLowerCase() !== values[2].toLowerCase());
      } else if (/^\$\{endIf\}$/i.test(command)) skipped.pop();
      else if (skipped.includes(true)) continue;
      else if (command === 'Push') stack.push(values[0]);
      else if (command === 'Pop') variables[words[0]] = stack.pop();
      else if (command === 'ReadRegStr') variables[words[0]] = (values[1] === 'HKCU' && registry[account][values[2]]) || '';
      else if (command === 'StrLen') variables[words[0]] = String(values[1].length);
      else if (command === 'StrCpy') variables[words[0]] = values[2] ? values[1].slice(0, Number(values[2])) : values[1];
      else if (command === 'DeleteRegKey') {
        assert.equal(values[0], 'HKCU');
        for (const key of Object.keys(registry[account])) if (key === values[1] || key.startsWith(`${values[1]}\\`)) delete registry[account][key];
      } else if (line.startsWith('!insertmacro UAC_AsUser_Call Function ')) {
        // Without this flag the function has the folder of another process.
        assert.equal(words.at(-1), '${UAC_SYNCINSTDIR}');

        run(between(`Function ${words[2]}`, 'FunctionEnd'), 'user');
      } else assert.fail(`not imitated: ${line}`);
    }

    assert.deepEqual([stack, skipped], [[], []]);
  };

  run(between('!macro customUnInstall', '!macroend'), 'admin');
  return registry;
}

const entry = (folder) => ({ [PROTOCOL]: 'URL:ricecall', [COMMAND]: commandOf(folder) });

test('both kinds of installer have the file', () => {
  for (const config of CONFIGS) assert.equal(JSON.parse(read(config)).nsis.include, include);
});

test('the file removes the link that the App registers', () => {
  assert.match(read('src/main/electron.ts'), /setAsDefaultProtocolClient\('ricecall'/);
  assert.deepEqual(uninstall({ user: entry(X64) }).user, {});
  assert.deepEqual(uninstall({ folder: 'D:\\Games\\Rice Call', user: entry('D:\\Games\\Rice Call') }).user, {});
});

test('Windows does not tell capital letters apart in a path', () => {
  assert.deepEqual(uninstall({ user: entry(X64.toLowerCase()) }).user, {});
});

for (const [name, folder, registered] of [
  ['the 32-bit one is removed and the link opens the 64-bit one', IA32, X64],
  ['the 64-bit one is removed and the link opens the 32-bit one', X64, IA32],
  ['the link opens a copy whose folder begins the same', X64, `${X64}\\RiceCall.exe`],
  ['the link opens a portable copy', X64, 'C:\\Users\\somebody\\AppData\\Local\\Temp\\RiceCall'],
]) {
  test(`the link stays when ${name}`, () => {
    assert.deepEqual(uninstall({ folder, user: entry(registered) }).user, entry(registered));
  });
}

test('an update keeps the link', () => {
  assert.deepEqual(uninstall({ isUpdated: true, user: entry(X64) }).user, entry(X64));
});

test('nothing happens without a link, and what else is there stays', () => {
  const others = { 'Software\\Classes\\ricecall2': 'x', 'Software\\Classes\\other': 'x' };
  assert.deepEqual(uninstall({ user: others }).user, others);
  assert.deepEqual(uninstall({ user: { ...others, ...entry(X64) } }).user, others);
});

test('the link of the user who started the uninstaller is removed, not the one of the administrator it goes on as', () => {
  const { user, admin } = uninstall({ user: entry(X64), admin: entry(X64) });
  assert.deepEqual([user, admin], [{}, entry(X64)]);
});
