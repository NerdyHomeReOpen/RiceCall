// The network check takes only names and addresses of computers.
import assert from 'node:assert/strict';
import { test } from 'node:test';

const { getDiagnosisDuration, isDiagnosisTarget } = await import('@/main/network/targets');

test('names and addresses of computers are tested', () => {
  for (const target of ['api.example.com', 'localhost', 'a', 'xn--fiqs8s.example', '203.0.113.7', '2001:db8::1']) assert.equal(isDiagnosisTarget(target), true, target);
});

test('anything else is left out', () => {
  for (const target of ['', ' ', '-api.example.com', 'api.example.com-', 'a b', 'https://example.com', 'a/b', '..', 'a..b', 'a'.repeat(254), null, undefined, 7, {}]) {
    assert.equal(isDiagnosisTarget(target), false, String(target));
  }
});

test('the time of a diagnosis is a number of seconds within limits', () => {
  assert.deepEqual([3, 10, undefined, 0, -5, 9999, NaN, '3'].map(getDiagnosisDuration), [3, 10, 3, 1, 1, 60, 3, 3]);
});
