// Copied from RiceCallBlueprint/shared/http.ts by scripts/sync-shared.mjs. Do not edit; change the source and run the script.
// Limited to strings and numbers since a query string carries text that the service parses back.
export type HttpQueryValues = Partial<Record<string, string | number>>;

export type Get<Query extends HttpQueryValues, Data> = { method: 'GET'; query: Query; data: Data };
export type Post<Body, Data> = { method: 'POST'; body: Body; data: Data };

// Each service has its own table keyed by path, since two services may use the same path.
export type HttpApi = Record<string, Get<HttpQueryValues, unknown> | Post<unknown, unknown>>;

export type HttpGetPath<Api extends HttpApi> = { [P in keyof Api]: Api[P] extends { method: 'GET' } ? P : never }[keyof Api];
export type HttpPostPath<Api extends HttpApi> = { [P in keyof Api]: Api[P] extends { method: 'POST' } ? P : never }[keyof Api];
export type HttpData<Api extends HttpApi, P extends keyof Api> = Api[P]['data'];
export type HttpQuery<Api extends HttpApi, P extends HttpGetPath<Api>> = Api[P] extends { query: infer Query extends HttpQueryValues } ? Query : never;
export type HttpBody<Api extends HttpApi, P extends HttpPostPath<Api>> = Api[P] extends { body: infer Body } ? Body : never;
export type HttpSuccess<Data> = { data: Data; message: string };
export type HttpFailure = { message: string; data?: ApiFailureData };

// A failure as every caller sees it, whatever carried it (HTTP, socket ack, socket error event, handshake); message is the i18n key that identifies it.
export type ApiFailure = { status: number; message: string; data?: ApiFailureData };

// Extra values a failure carries for the caller to show (seconds to wait, suspension end).
export type ApiFailureData = { retryAfterSeconds?: number; suspendedUntil?: number };

// What every api function returns; message is the i18n key of a success message, when the service sends one.
export type ApiResult<T> = { ok: true; data: T; message?: string } | { ok: false; error: ApiFailure };
