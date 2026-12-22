import assert from 'node:assert/strict';
import { test } from 'node:test';

const { findUpdate } = await import('@/main/app-update/find');
const update = (version) => ({ isUpdateAvailable: true, version });
const upToDate = { isUpdateAvailable: false };

function checker(answers) {
  const asked = [];

  const check = async (channel) => {
    asked.push(channel);
    const answer = answers[channel];
    if (answer instanceof Error) throw answer;
    return answer;
  };

  return { asked, check };
}

test('the stable channel is the only one asked by default', async () => {
  const { asked, check } = checker({ latest: update('1.0.0') });
  assert.equal((await findUpdate('latest', check)).version, '1.0.0');
  assert.deepEqual(asked, ['latest']);
});

test('the dev channel falls back to the stable one', async () => {
  const { asked, check } = checker({ dev: upToDate, latest: update('1.0.0') });
  assert.equal((await findUpdate('dev', check)).version, '1.0.0');
  assert.deepEqual(asked, ['dev', 'latest']);
});

test('no update on any channel resolves to null', async () => {
  assert.equal(await findUpdate('dev', checker({ dev: upToDate, latest: upToDate }).check), null);
  assert.equal(await findUpdate('latest', checker({ latest: null }).check), null);
});

test('a failed check rejects instead of reporting the newest version', async () => {
  await assert.rejects(findUpdate('latest', checker({ latest: new Error('offline') }).check), /offline/);
  await assert.rejects(findUpdate('dev', checker({ dev: new Error('dev offline'), latest: upToDate }).check), /dev offline/);
});

test('a failed dev check still offers a stable update', async () => {
  const { check } = checker({ dev: new Error('offline'), latest: update('1.0.0') });
  assert.equal((await findUpdate('dev', check)).version, '1.0.0');
});
