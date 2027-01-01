// How good the voice is goes into the log of the user's own computer: when it breaks and when much of it is lost, not all the time, and never with an address.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createElement } from 'react';

import { mount } from './web-rtc-stubs.mjs';

const { describeVoiceQuality, readVoiceQuality } = await import('@/hooks/web-rtc/voice-quality');
const { useVoiceQualityLog } = await import('@/hooks/web-rtc/useVoiceQualityLog');
const ADDRESS = '203.0.113.7';

const stats = ({ lost = 0, received = 0, jitter = 0.012, protocol = 'udp', type = 'inbound-rtp', sent = 0 }) => [
  { id: 'P1', type: 'candidate-pair', state: 'failed', nominated: false, localCandidateId: 'L0' },
  { id: 'P2', type: 'candidate-pair', state: 'succeeded', nominated: true, localCandidateId: 'L1' },
  { id: 'L0', type: 'local-candidate', protocol: 'tcp', address: ADDRESS, ip: ADDRESS },
  { id: 'L1', type: 'local-candidate', protocol, address: ADDRESS, ip: ADDRESS },
  { id: 'R1', type: 'remote-candidate', address: ADDRESS },
  { id: 'O1', type: 'outbound-rtp', packetsSent: sent },
  { id: 'I1', type, packetsLost: lost, packetsReceived: received, jitter },
];

const before = (lost, received) => ({ protocol: 'udp', lossRate: 0, jitterMs: 0, totals: { lost, received } });

test('the loss is that of the packets since the last reading', () => {
  const first = readVoiceQuality(stats({ lost: 10, received: 90 }), 'recv', null);
  assert.equal(first.lossRate, 0);
  const second = readVoiceQuality(stats({ lost: 20, received: 180 }), 'recv', first);
  assert.equal(second.lossRate, 0.1);
  assert.equal(readVoiceQuality(stats({ lost: 20, received: 180 }), 'recv', second).lossRate, 0);
});

test('several voices count together, and the worst jitter counts', () => {
  const both = [...stats({ lost: 0, received: 100, jitter: 0.004 }), { id: 'I2', type: 'inbound-rtp', packetsLost: 100, packetsReceived: 0, jitter: 0.05 }];
  const quality = readVoiceQuality(both, 'recv', before(0, 0));
  assert.deepEqual([quality.lossRate, quality.jitterMs], [0.5, 50]);
});

test('for the own voice, what Main Service misses is compared with what was sent', () => {
  const quality = readVoiceQuality(stats({ type: 'remote-inbound-rtp', lost: 25, sent: 100 }), 'send', before(0, 0));
  assert.equal(quality.lossRate, 0.25);
});

test('numbers that start again are no loss', () => {
  assert.equal(readVoiceQuality(stats({ lost: 1, received: 5 }), 'recv', before(400, 9000)).lossRate, 0);
});

test('while the connection breaks, the way it had is still told', () => {
  const broken = stats({ lost: 0, received: 10, protocol: 'tcp' }).map((report) => (report.type === 'candidate-pair' ? { ...report, state: 'failed', nominated: false } : report));
  assert.equal(readVoiceQuality([...broken, { id: 'T1', type: 'transport', selectedCandidatePairId: 'P2' }], 'recv', null).protocol, 'tcp');
  assert.equal(readVoiceQuality(broken, 'recv', { ...before(0, 5), protocol: 'tcp' }).protocol, 'tcp');
  assert.equal(readVoiceQuality(broken, 'recv', null).protocol, 'unknown');
});

test('without a voice there is nothing to say', () => {
  assert.equal(readVoiceQuality(stats({ type: 'other' }), 'recv', null), null);
});

test('the line has the way, the loss and the jitter, and no address', () => {
  const line = describeVoiceQuality(readVoiceQuality(stats({ lost: 73, received: 927, jitter: 0.0421, protocol: 'tcp' }), 'recv', before(0, 0)));
  assert.equal(line, 'tcp, 7.3% lost, jitter 42ms');
  assert.doesNotMatch(line, /\d+\.\d+\.\d+\.\d+/);
});

// A transport whose numbers a test sets.
function createTransport() {
  const listeners = new Set();
  let reports = [];

  return {
    connectionState: 'connected',
    on: (_, listener) => void listeners.add(listener),
    getStats: async () => new Map(reports.map((report) => [report.id, report])),
    tell: (numbers) => void (reports = stats(numbers)),
    become(state) {
      this.connectionState = state;
      listeners.forEach((listener) => listener(state));
    },
  };
}

async function openVoiceLog(t) {
  t.mock.timers.enable({ apis: ['setInterval', 'Date'], now: 1_000_000 });
  const { mock } = t.mock.method(window.electronLog, 'warn', () => {});
  const receiveTransportRef = { current: createTransport() };
  const refs = { sendTransportRef: { current: null }, receiveTransportRef };

  await mount(
    t,
    createElement(() => {
      useVoiceQualityLog(refs);
      return null;
    }),
  );

  return {
    refs,
    transport: receiveTransportRef.current,
    wait: async (seconds) => {
      for (let i = 0; i < seconds; i += 5) {
        t.mock.timers.tick(5_000);
        await new Promise((resolve) => setImmediate(resolve));
      }
    },
    lines: () => mock.calls.map(({ arguments: parts }) => parts.join(' ')),
  };
}

test('a voice that loses more than 5% is written down, once a minute at most', async (t) => {
  const log = await openVoiceLog(t);
  let [lost, received] = [0, 1_000];

  const pass = async (seconds, lossOfHundred) => {
    for (let i = 0; i < seconds; i += 5) {
      lost += lossOfHundred;
      received += 100 - lossOfHundred;
      log.transport.tell({ lost, received });
      await log.wait(5);
    }
  };

  await pass(30, 5);
  assert.deepEqual(log.lines(), []);
  await pass(55, 20);
  assert.equal(log.lines().length, 1);
  assert.match(log.lines()[0], /Voice \(recv\) loses packets: udp, 20\.0% lost, jitter 12ms/);
  await pass(60, 20);
  assert.equal(log.lines().length, 2);
});

test('a voice that breaks is written down with what it was like before', async (t) => {
  const log = await openVoiceLog(t);
  log.transport.tell({ lost: 0, received: 100 });
  await log.wait(5);
  log.transport.tell({ lost: 3, received: 197 });
  await log.wait(5);
  log.transport.become('disconnected');
  log.transport.become('failed');
  assert.deepEqual(log.lines().length, 1);
  assert.match(log.lines()[0], /Voice \(recv\) is disconnected, before that: udp, 3\.0% lost, jitter 12ms/);
});

test('leaving a channel is no break', async (t) => {
  const log = await openVoiceLog(t);
  log.transport.tell({ lost: 0, received: 100 });
  await log.wait(5);
  log.refs.receiveTransportRef.current = null;
  await log.wait(5);
  log.transport.become('failed');
  assert.deepEqual(log.lines(), []);
});
