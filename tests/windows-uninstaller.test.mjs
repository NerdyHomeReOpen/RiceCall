// Runs build-nsis/uninstaller.nsh against an imitated Windows, since the uninstaller itself only runs on a real one.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const { include } = JSON.parse(read('electron-builder.json')).nsis;

const lines = read(include)
  .split('\n')
  .map((line) => line.trim())
  .filter((line) => line && !line.startsWith('#'));

const between = (start, end) => lines.slice(lines.indexOf(start) + 1, lines.indexOf(end, lines.indexOf(start)));
const PROTOCOL = 'Software\\Classes\\ricecall';
const COMMAND = `${PROTOCOL}\\shell\\open\\command`;
const X64 = 'C:\\Program Files\\RiceCall';
const IA32 = 'C:\\Program Files (x86)\\RiceCall';
const DESKTOP = 'C:\\Users\\Public\\Desktop\\RiceCall.lnk';
const START_MENU = 'C:\\ProgramData\\Microsoft\\Windows\\Start Menu\\Programs\\RiceCall.lnk';

const DEFINES = {
  '${APP_EXECUTABLE_FILENAME}': 'RiceCall.exe',
  '${SHORTCUT_NAME}': 'RiceCall',
  '${INSTALL_REGISTRY_KEY}': 'install',
  '${APP_DESCRIPTION}': 'RiceCall',
  '${APP_ID}': 'com.null.rcvoice',
  '$DESKTOP': 'C:\\Users\\Public\\Desktop',
  '$SMPROGRAMS': 'C:\\ProgramData\\Microsoft\\Windows\\Start Menu\\Programs',
  '$TEMP': 'C:\\Temp',
};

// As Electron writes it.
const commandOf = (folder) => `"${folder}\\RiceCall.exe" "%1"`;

// The part of NSIS that the file uses. `user` started the uninstaller, and `admin` is who it goes on as. `other` is the folder of the version for the other kind of processor.
function uninstall({ folder = X64, isUpdated = false, user = {}, admin = {}, other = null, shortcuts = [DESKTOP, START_MENU] }) {
  const registry = { user: { ...user }, admin: { ...admin } };
  const folders = new Set([folder, ...(other ? [other] : [])]);
  const programs = new Set([...folders].map((place) => `${place}\\RiceCall.exe`));

  // Where each shortcut leads and in which folder it starts the App: both versions have put theirs in the same place, the other one last.
  const links = new Map(shortcuts.map((place) => [place, { program: `${other ?? folder}\\RiceCall.exe`, folder: other ?? folder }]));

  const installed = new Map([folder, other].filter(Boolean).map((place) => [place === IA32 ? '32' : '64', place]));
  const variables = { $INSTDIR: folder };

  // Each part of the uninstaller begins in the folder that it removes.
  const standsIn = { user: folder, admin: folder };

  const run = (script, account) => {
    let view = '32';
    const stack = [];
    const fill = (text) => text.replace(/\$\{\w+\}|\$\w+/g, (name) => DEFINES[name] ?? variables[name] ?? name);
    const skipped = [];
    const isThere = (path) => programs.has(path) || links.has(path);

    for (const line of script) {
      const [command, ...words] = line.match(/'[^']*'|"[^"]*"|\S+/g);
      const values = words.map((word) => fill(word.replace(/^(['"])(.*)\1$/, '$2')));

      if (/^\$\{ifNot\}$/i.test(command)) {
        assert.deepEqual(words, ['${isUpdated}']);
        skipped.push(isUpdated);
      } else if (/^\$\{if\}$/i.test(command)) {
        if (words[0] === '${FileExists}') skipped.push(!isThere(values[1]));
        else {
          assert.equal(words[1], '==');
          skipped.push(values[0].toLowerCase() !== values[2].toLowerCase());
        }
      } else if (/^\$\{endIf\}$/i.test(command)) skipped.pop();
      else if (skipped.includes(true)) continue;
      else if (command === 'Push') stack.push(values[0]);
      else if (command === 'Pop') variables[words[0]] = stack.pop();
      else if (command === 'SetRegView') [view] = values;
      else if (command === 'ReadRegStr') {
        if (values[1] === 'HKLM') variables[words[0]] = (values[2] === 'install' && values[3] === 'InstallLocation' && installed.get(view)) || '';
        else variables[words[0]] = registry[account][values[2]] ?? '';
      } else if (command === 'StrLen') variables[words[0]] = String(values[1].length);
      else if (command === 'StrCpy') variables[words[0]] = values[2] ? values[1].slice(0, Number(values[2])) : values[1];
      else if (command === 'DeleteRegKey') {
        assert.equal(values[0], 'HKCU');
        for (const key of Object.keys(registry[account])) if (key === values[1] || key.startsWith(`${values[1]}\\`)) delete registry[account][key];
      } else if (command === 'SetOutPath') standsIn[account] = values[0];
      else if (command === 'RMDir') {
        assert.equal(values.length, 1, 'only an empty folder is removed');
        if (!Object.values(standsIn).includes(values[0])) folders.delete(values[0]);
      } else if (command === 'CreateShortCut') links.set(values[0], { program: values[1], folder: standsIn[account] });
      else if (command === 'WinShell::SetLnkAUMI') assert.ok(links.has(values[0]));
      else if (line.startsWith('!insertmacro UAC_AsUser_Call Function ')) {
        // Without this flag the function has the folder of another process.
        assert.equal(words.at(-1), '${UAC_SYNCINSTDIR}');

        run(between(`Function ${words[2]}`, 'FunctionEnd'), 'user');
      } else assert.fail(`not imitated: ${line}`);
    }

    assert.deepEqual([stack, skipped], [[], []]);
  };

  run(between('!macro customUnInit', '!macroend'), 'admin');

  // What electron-builder does in between: the files, and without an update the shortcuts, and the own entry in the registry.
  programs.delete(`${folder}\\RiceCall.exe`);

  if (!isUpdated) for (const place of [DESKTOP, START_MENU]) links.delete(place);
  installed.delete(folder === IA32 ? '32' : '64');
  run(between('!macro customUnInstall', '!macroend'), 'admin');
  return { ...registry, folders: [...folders], links: Object.fromEntries(links) };
}

const entry = (folder) => ({ [PROTOCOL]: 'URL:ricecall', [COMMAND]: commandOf(folder) });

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

test('no empty folder is left, and an update keeps the folder for the new version', () => {
  assert.deepEqual(uninstall({}).folders, []);
  assert.deepEqual(uninstall({ isUpdated: true }).folders, [X64]);
});

test('without another version the shortcuts are gone', () => {
  assert.deepEqual(uninstall({}).links, {});
});

for (const [name, folder, other] of [
  ['32-bit', IA32, X64],
  ['64-bit', X64, IA32],
]) {
  test(`the ${name} version is removed: the shortcuts start the other one, whose folder stays`, () => {
    const { folders, links } = uninstall({ folder, other });
    const link = { program: `${other}\\RiceCall.exe`, folder: other };
    assert.deepEqual([folders, links], [[other], { [DESKTOP]: link, [START_MENU]: link }]);
  });
}

test('a shortcut that the user has deleted does not come back', () => {
  assert.deepEqual(Object.keys(uninstall({ other: IA32, shortcuts: [START_MENU] }).links), [START_MENU]);
});
