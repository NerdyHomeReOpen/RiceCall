// Copied from RiceCallBlueprint/shared/api-error-cases.mjs by scripts/sync-shared.mjs. Do not edit; change the source and run the script.
// Cases every product runs against its copy of api-error.ts, so a local edit to the shared failure rules shows up as a failure.

export const toApiFailureCases = [
  {
    name: 'JSON with message keeps it and data',
    input: [429, { message: 'message:too-many-requests', data: { retryAfterSeconds: 30 } }],
    expected: { status: 429, message: 'message:too-many-requests', data: { retryAfterSeconds: 30 } },
  },
  { name: 'JSON with message and no data', input: [404, { message: 'message:user-not-found' }], expected: { status: 404, message: 'message:user-not-found' } },
  { name: 'gateway HTML (null body) keeps the status', input: [502, null], expected: { status: 502, message: 'message:service-unavailable' } },
  { name: 'empty object body', input: [500, {}], expected: { status: 500, message: 'message:service-unavailable' } },
  { name: 'non-string message', input: [400, { message: 42 }], expected: { status: 400, message: 'message:service-unavailable' } },
  { name: 'status 0 without body becomes 502', input: [0, null], expected: { status: 502, message: 'message:service-unavailable' } },
];

export const shouldRetryCases = [
  { name: 'GET no response', input: [{ status: 0, message: 'message:service-unavailable' }, 'GET'], expected: true },
  { name: 'GET timeout', input: [{ status: 0, message: 'message:request-timeout' }, 'GET'], expected: true },
  { name: 'GET 502', input: [{ status: 502, message: 'message:service-unavailable' }, 'GET'], expected: true },
  { name: 'GET 524', input: [{ status: 524, message: 'message:service-unavailable' }, 'GET'], expected: true },
  { name: 'GET 500', input: [{ status: 500, message: 'message:get-data-failed' }, 'GET'], expected: false },
  { name: 'GET 429', input: [{ status: 429, message: 'message:too-many-requests' }, 'GET'], expected: false },
  { name: 'POST no response', input: [{ status: 0, message: 'message:service-unavailable' }, 'POST'], expected: false },
  { name: 'POST 502', input: [{ status: 502, message: 'message:service-unavailable' }, 'POST'], expected: false },
  { name: 'POST 503', input: [{ status: 503, message: 'message:service-unavailable' }, 'POST'], expected: true },
  { name: 'PUT 503', input: [{ status: 503, message: 'message:service-unavailable' }, 'PUT'], expected: true },
  { name: 'DELETE 504', input: [{ status: 504, message: 'message:service-unavailable' }, 'DELETE'], expected: false },
];

export const readFetchFailureCases = [
  {
    name: 'FetchError with a JSON answer keeps the key and data',
    input: { response: { status: 429 }, data: { message: 'message:too-many-requests', data: { retryAfterSeconds: 5 } } },
    expected: { status: 429, message: 'message:too-many-requests', data: { retryAfterSeconds: 5 } },
  },
  { name: 'FetchError with an HTML answer keeps the status', input: { response: { status: 502 }, data: '<html>' }, expected: { status: 502, message: 'message:service-unavailable' } },
  { name: 'FetchError without a response is no response', input: { cause: new TypeError('fetch failed') }, expected: { status: 0, message: 'message:service-unavailable' } },
  { name: 'FetchError caused by a timeout signal is a timeout', input: { cause: new DOMException('timed out', 'TimeoutError') }, expected: { status: 0, message: 'message:request-timeout' } },
];
