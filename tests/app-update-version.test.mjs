import assert from 'node:assert/strict';
import { test } from 'node:test';

const { compareVersions, isInstallFailed, isMinorUpdate } = await import('@/main/app-update/version');

test('an update that changes only the last number is minor', () => {
  assert.equal(isMinorUpdate('0.4.0', '0.4.1'), true);
  assert.equal(isMinorUpdate('0.4.1', '0.4.2-dev.3'), true);
});

test('an update that changes the first or middle number is major', () => {
  assert.equal(isMinorUpdate('0.4.9', '0.5.0'), false);
  assert.equal(isMinorUpdate('0.4.0', '1.4.0'), false);
});

test('versions compare by number, and a prerelease comes before its release', () => {
  assert.ok(compareVersions('0.4.1-dev.3', '0.4.1') < 0);
  assert.ok(compareVersions('0.4.10', '0.4.9') > 0);
  assert.equal(compareVersions('0.4.1', '0.4.1'), 0);
});

test('an install failed only when the running version is still older than the pending one', () => {
  assert.equal(isInstallFailed('0.4.0', '0.4.1'), true);
  assert.equal(isInstallFailed('0.4.1', '0.4.1'), false);
  assert.equal(isInstallFailed('0.4.2', '0.4.1'), false);
  assert.equal(isInstallFailed('0.4.0', null), false);
});
