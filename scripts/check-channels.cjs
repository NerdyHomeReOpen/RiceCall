// The preload script and the code around it name the same channels: Electron says nothing about one that nobody hears.
const fs = require('node:fs');

const path = require('node:path');
const { Script, createContext } = require('node:vm');

// The package registers these by itself.
const PACKAGE_CHANNELS = ['enable-loopback-audio', 'disable-loopback-audio'];

const read = (directory, isSource) =>
  fs
    .readdirSync(directory, { recursive: true })
    .filter((file) => isSource.test(file))
    .map((file) => fs.readFileSync(path.join(directory, file), 'utf8'))
    .join('\n');

const find = (text, pattern) => new Set([...text.matchAll(pattern)].map(([, name]) => name));
const preload = fs.readFileSync('src/main/preload.js', 'utf8');
const source = read('src', /\.tsx?$/);
const main = read('src/main', /\.ts$/);
const config = fs.readFileSync('src/configs/socket.ts', 'utf8');
const sent = find(preload, /ipcRenderer\.(?:send|sendSync)\(\s*'([^']+)'/g);
const invoked = find(preload, /ipcRenderer\.invoke\(\s*'([^']+)'/g);
const listened = find(main, /ipcMain\.(?:on|once)\(\s*'([^']+)'/g);
const handled = find(main, /ipcMain\.handle\(\s*'([^']+)'/g);

// The lists are constants of the preload script, which a later script in the same context can read.
const context = createContext({ require: () => ({ ipcRenderer: {}, contextBridge: { exposeInMainWorld: () => {} } }) });

new Script(preload).runInContext(context);

const listOf = (name) => [...new Script(name).runInContext(context)];

const keysOf = (name) => {
  const [, body] = config.match(new RegExp(`const ${name}\\b[^=]*= \\{\\n([\\s\\S]*?)\\n\\};`));
  return [...find(body, /^ {2}(\w+):/gm)];
};

const heard = [...keysOf('RELAYED_EVENTS'), ...find(source, /\.listen\(\s*'([^']+)'/g), ...find(source, /\bipc\.socket\.on\(\s*'([^']+)'/g)];
const without = (names, others) => [...new Set(names)].filter((name) => !new Set(others).has(name));

const problems = {
  'Sent by the preload script, without a listener in the main process': without(sent, listened),
  'Invoked by the preload script, without a handler in the main process': without(invoked, [...handled, ...PACKAGE_CHANNELS]),
  'Registered in the main process, and not used by the preload script': without([...listened, ...handled], [...sent, ...invoked]),
  'Actions of the socket that SOCKET_SEND_CHANNELS in the preload script does not have': without(keysOf('SENT_EVENTS'), listOf('SOCKET_SEND_CHANNELS')),
  'In SOCKET_SEND_CHANNELS, and no action of the socket': without(listOf('SOCKET_SEND_CHANNELS'), keysOf('SENT_EVENTS')),
  'Requests of the socket that SOCKET_EMIT_CHANNELS in the preload script does not have': without(keysOf('EMIT_EVENT_METHODS'), listOf('SOCKET_EMIT_CHANNELS')),
  'In SOCKET_EMIT_CHANNELS, and no request of the socket': without(listOf('SOCKET_EMIT_CHANNELS'), keysOf('EMIT_EVENT_METHODS')),
  'Heard by a screen, and not in LISTEN_CHANNELS of the preload script': without(heard, listOf('LISTEN_CHANNELS')),
  'In LISTEN_CHANNELS, and not heard by any screen': without(listOf('LISTEN_CHANNELS'), heard),
  'Put together at run time, so that the lists cannot be complete': [...find(source, /modules\.default\.listen\(\s*`([^`]+)`/g)],
};

for (const [title, channels] of Object.entries(problems)) {
  if (!channels.length) continue;
  process.stderr.write(`${title}:\n${channels.map((channel) => `  ${channel}\n`).join('')}`);
  process.exitCode = 1;
}
