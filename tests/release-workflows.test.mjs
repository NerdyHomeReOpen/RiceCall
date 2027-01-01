// What the workflows of this repository may change, and which steps of others they run.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { test } from 'node:test';

const FOLDER = new URL('../.github/workflows/', import.meta.url);
const workflows = readdirSync(FOLDER).map((name) => [name, readFileSync(new URL(name, FOLDER), 'utf8')]);

for (const [name, text] of workflows) {
  test(`${name} only reads, except for the job that publishes`, () => {
    assert.match(text, /^permissions:\n  contents: read\n/m);
    const writing = text.split(/^  (?=[a-z]+:\n)/m).filter((job) => job.includes('contents: write'));

    assert.deepEqual(
      writing.map((job) => job.split(':')[0]),
      name.startsWith('release-') ? ['release'] : [],
    );
  });

  test(`${name} runs the steps of others in one fixed version`, () => {
    const steps = [...text.matchAll(/uses: (\S+)/g)].map((match) => match[1]).filter((step) => !step.startsWith('actions/'));
    for (const step of steps) assert.match(step, /@[\da-f]{40}$/);
  });
}
