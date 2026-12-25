import assert from 'node:assert/strict';
import { test } from 'node:test';

const { nextProfile, decideSecondInstance } = await import('@/main/instance/decide');

test('extra instances take the numbered profiles after the default one, up to 10', () => {
  assert.equal(nextProfile('default'), '2');
  assert.equal(nextProfile('2'), '3');
  assert.equal(nextProfile('9'), '10');
  assert.equal(nextProfile('10'), null);
});

test('a named profile has no next profile', () => {
  assert.equal(nextProfile('work'), null);
  assert.equal(nextProfile('t1'), null);
});

test('a deep link goes to the running instance', () => {
  assert.deepEqual(decideSecondInstance(['RiceCall.exe', 'ricecall://join?serverId=1'], 'default'), { kind: 'deep-link', url: 'ricecall://join?serverId=1' });
});

test('launching the App again opens the next numbered profile', () => {
  assert.deepEqual(decideSecondInstance(['RiceCall.exe'], 'default'), { kind: 'open', profile: '2' });
});

test('an instance opened for the next profile passes the launch on when that profile is already running', () => {
  assert.deepEqual(decideSecondInstance(['RiceCall.exe', '--profile=2', '--auto-instance'], '2'), { kind: 'open', profile: '3' });
});

test('a shortcut for a profile that is already running brings its window forward', () => {
  assert.deepEqual(decideSecondInstance(['RiceCall.exe', '--profile=work'], 'work'), { kind: 'focus' });
  assert.deepEqual(decideSecondInstance(['RiceCall.exe', '--profile=2'], '2'), { kind: 'focus' });
});

test('when every numbered profile is taken the running window comes forward instead', () => {
  assert.deepEqual(decideSecondInstance(['RiceCall.exe', '--profile=10', '--auto-instance'], '10'), { kind: 'focus' });
});
