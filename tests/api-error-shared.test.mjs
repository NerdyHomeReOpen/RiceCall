import assert from 'node:assert/strict';
import { test } from 'node:test';

import { shouldRetryCases, toApiFailureCases } from './api-error-cases.mjs';

const { shouldRetry, toApiFailure } = await import('@/shared/api-error');

for (const { name, input, expected } of toApiFailureCases) {
  test(`toApiFailure: ${name}`, () => {
    assert.deepEqual(toApiFailure(...input), expected);
  });
}

for (const { name, input, expected } of shouldRetryCases) {
  test(`shouldRetry: ${name}`, () => {
    assert.equal(shouldRetry(...input), expected);
  });
}
