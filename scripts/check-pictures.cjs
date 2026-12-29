// Every picture in public/ is used, or listed with a reason in unused-pictures.json. Every picture and sound that is named is there.
const fs = require('node:fs');

const path = require('node:path');
const LIST = 'scripts/unused-pictures.json';
const PICTURE = /\.(?:svg|png|jpe?g|webp|gif|ico)$/i;
const FILE = String.raw`\.(?:svg|png|jpe?g|webp|gif|ico|mp3|wav)\b`;

// A path from the root of the site, as in url('/…'), src="/…" and '/…'. One put together at run time (`/im/${name}.png`) matches as it is written, so it fails.
const SITE_PATH = new RegExp(String.raw`(?<=['"\`(])/(?!/)[^'"\`()\s]*${FILE}`, 'gi');

const SOURCES = [
  { directory: 'src', files: /\.(?:tsx?|css)$/, names: SITE_PATH },
  { directory: 'public', files: /\.html$/, names: SITE_PATH },
  // Scripts name pictures relative to public/, and the packaging relative to the repository.
  { directory: 'scripts', files: /\.cjs$/, names: new RegExp(String.raw`(?<=')[^'$\s]+${FILE}(?=')`, 'gi') },
  { directory: '.', files: /^electron-builder[^/]*\.json$/, names: new RegExp(String.raw`(?<="(?:\./)?public/)[^"]+${FILE}(?=")`, 'gi') },
];

// Names as the disk spells them: macOS and Windows would also open a path in the wrong case, Linux and the web host would not.
const list = (directory, isRecursive = true) => fs.readdirSync(directory, { recursive: isRecursive }).map((file) => file.replaceAll('\\', '/'));

const names = SOURCES.flatMap(({ directory, files, names: pattern }) =>
  list(directory, directory !== '.')
    .filter((file) => files.test(file))
    .flatMap((file) => (fs.readFileSync(path.join(directory, file), 'utf8').match(pattern) ?? []).map((name) => ({ name, file: path.posix.join(directory, file) }))),
);

const publicFiles = new Set(list('public'));
const used = new Set(names.map(({ name }) => name.replace(/^\//, '')));
const reasons = JSON.parse(fs.readFileSync(LIST, 'utf8'));
const listed = Object.keys(reasons);

const problems = {
  [`Pictures that nothing uses (delete them, or write in ${LIST} what they wait for)`]: [...publicFiles].filter((file) => PICTURE.test(file) && !used.has(file) && !Object.hasOwn(reasons, file)),
  [`Used pictures that are still in ${LIST}`]: listed.filter((file) => used.has(file)),
  [`Pictures in ${LIST} that are not in public/`]: listed.filter((file) => !publicFiles.has(file)),
  [`Pictures in ${LIST} without a reason`]: listed.filter((file) => !String(reasons[file]).trim()),
  'Paths that are not in public/': [...new Set(names.filter(({ name }) => !publicFiles.has(name.replace(/^\//, ''))).map(({ name, file }) => `${file}: ${name}`))],
};

for (const [title, files] of Object.entries(problems)) {
  if (!files.length) continue;
  process.stderr.write(`${title}:\n${files.map((file) => `  ${file}\n`).join('')}`);
  process.exitCode = 1;
}
