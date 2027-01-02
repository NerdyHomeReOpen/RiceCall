// What the workflows of this repository may change, which steps of others they run, and what the installers of both versions have in common.
const fs = require('node:fs');

const WORKFLOWS = '.github/workflows';
const INSTALLERS = ['electron-builder.json', 'electron-builder-dev.json'];
const problems = [];

for (const name of fs.readdirSync(WORKFLOWS)) {
  const text = fs.readFileSync(`${WORKFLOWS}/${name}`, 'utf8');
  if (!/^permissions:\n {2}contents: read\n/m.test(text)) problems.push(`${name}: start with "permissions:" and "contents: read"`);

  const writing = text
    .split(/^jobs:\n/m)[1]
    .split(/^ {2}(?=[\w-]+:\n)/m)
    .filter((job) => job.includes(': write'))
    .map((job) => job.split(':')[0]);

  const allowed = name.startsWith('release-') ? ['release'] : [];
  if (writing.join() !== allowed.join()) problems.push(`${name}: only the job that publishes may write, and here ${writing.join(', ') || 'none'} may`);

  for (const [, step] of text.matchAll(/uses: (\S+)/g)) {
    if (!step.startsWith('actions/') && !/@[\da-f]{40}$/.test(step)) problems.push(`${name}: ${step} can change; name it by the full ID of a commit`);
  }
}

const includes = INSTALLERS.map((file) => JSON.parse(fs.readFileSync(file, 'utf8')).nsis.include);

if (!includes[0] || includes[0] !== includes[1]) problems.push(`${INSTALLERS.join(' and ')}: nsis.include has to name the same file`);

if (problems.length) {
  process.stderr.write(`${problems.join('\n')}\n`);
  process.exitCode = 1;
}
