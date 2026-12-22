import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const { EMIT_EVENTS, ON_EVENTS, SEND_EVENTS } = await import('@/configs/socket');
const contract = readFileSync(new URL('../src/shared/main-service-socket.ts', import.meta.url), 'utf8');
const SFU_REQUESTS = ['connectSfuTransport', 'createSfuTransport', 'createSfuProducer', 'createSfuConsumer'];

function contractEvents(typeName) {
  const body = contract.match(new RegExp(`export type ${typeName} = \\{\\n([\\s\\S]*?)\\n\\};`))[1];
  return [...body.matchAll(/^ {2}(\w+):/gm)].map((match) => match[1]);
}

const sorted = (names) => [...names].sort();

test('the main process forwards every client event of the shared contract to Main Service', () => {
  assert.deepEqual(sorted(ON_EVENTS), sorted(contractEvents('ClientToServerEvents')));
});

test('the main process forwards every ack request of the shared contract and the SFU requests', () => {
  assert.deepEqual(sorted(EMIT_EVENTS), sorted([...contractEvents('ClientToServerEventsWithAck'), ...SFU_REQUESTS]));
});

// tokenUpdate and error stay in the main process (src/main/socket/{electron,web}.ts): it keeps the token and shows the failures.
test('the main process relays every server event of the shared contract to the screens except tokenUpdate and error', () => {
  assert.deepEqual(sorted(SEND_EVENTS), sorted(contractEvents('ServerToClientEvents').filter((name) => !['tokenUpdate', 'error'].includes(name))));
});

test('the App uses the 0.5.0 socket event names', () => {
  for (const name of ['sendChannelMessage', 'sendActionMessage', 'sendDirectMessage', 'markStranger']) assert.ok(ON_EVENTS.includes(name), name);
  for (const name of ['getShowViewer', 'sendShowGift', ...SFU_REQUESTS]) assert.ok(EMIT_EVENTS.includes(name), name);
  for (const name of ['joinSfuChannel', 'leaveSfuChannel', 'directMessage', 'channelMessage', 'actionMessage']) assert.ok(SEND_EVENTS.includes(name), name);
  for (const name of ['channelMessage', 'actionMessage', 'directMessage', 'stranger']) assert.ok(!ON_EVENTS.includes(name), name);
  for (const name of ['showViewer', 'showGift', 'sfuConnectTransport', 'sfuCreateTransport', 'sfuCreateProducer', 'sfuCreateConsumer']) assert.ok(!EMIT_EVENTS.includes(name), name);
  for (const name of ['sfuJoined', 'sfuLeft']) assert.ok(!SEND_EVENTS.includes(name), name);
});
