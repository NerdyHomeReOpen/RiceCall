// After a long break the user goes back to the group and the channel they were in.
import assert from 'node:assert/strict';
import { test } from 'node:test';

const { createReturnTracker } = await import('@/utils/return-to-place');
const MINUTE = 60_000;
const HOME = { serverId: 'server', displayId: '1001', channelId: 'channel' };

// What Main Service sends after a break that the user has stayed in the group for: it names no group.
const STILL_THERE = { status: 'online' };

const OUT = { currentServerId: null, currentChannelId: null };
const LOBBY = { currentServerId: 'server', currentChannelId: 'lobby' };

function start(t, place = HOME) {
  t.mock.timers.enable({ apis: ['Date'], now: 1_000_000 });
  const done = [];
  let current = place;

  const tracker = createReturnTracker({
    getPlace: () => current,
    enterServer: (serverId) => void done.push(['server', serverId]),
    enterChannel: ({ serverId, channelId }) => void done.push(['channel', serverId, channelId]),
  });

  return { ...tracker, done, pass: (minutes) => t.mock.timers.tick(minutes * MINUTE), move: (next) => void (current = next) };
}

test('the user goes back to the group first, and then to the channel', (t) => {
  const app = start(t);
  app.lose();
  app.pass(2);
  app.hear(OUT);
  assert.deepEqual(app.done, [['server', 'server']]);
  app.hear(LOBBY);

  assert.deepEqual(app.done, [
    ['server', 'server'],
    ['channel', 'server', 'channel'],
  ]);

  app.hear(LOBBY);
  assert.equal(app.done.length, 2);
});

test('nothing more is needed when the group leads to the same channel', (t) => {
  const app = start(t);
  app.lose();
  app.hear(OUT);
  app.hear({ currentServerId: 'server', currentChannelId: 'channel' });
  assert.deepEqual(app.done, [['server', 'server']]);
});

for (const [name, updates] of [
  ['stays', [STILL_THERE]],
  ['leaves or is removed', [OUT]],
  ['goes to another group and leaves it', [{ currentServerId: 'other', currentChannelId: 'room' }, OUT]],
  ['goes to another channel and leaves', [{ currentChannelId: 'room' }, OUT]],
]) {
  test(`after a short break somebody who ${name} is left alone`, (t) => {
    const app = start(t);
    app.lose();
    app.hear(STILL_THERE);
    app.pass(1);
    updates.forEach(app.hear);
    assert.deepEqual(app.done, []);
  });
}

test('a long break after a short one still leads back', (t) => {
  const app = start(t);
  app.lose();
  app.hear(STILL_THERE);
  app.lose();
  app.hear(OUT);
  assert.deepEqual(app.done, [['server', 'server']]);
});

for (const [minutes, isBack] of [
  [10, true],
  [10.1, false],
]) {
  test(`after ${minutes} minutes the user ${isBack ? 'still goes' : 'no longer goes'} back`, (t) => {
    const app = start(t);
    app.lose();
    app.pass(minutes);
    app.hear(OUT);
    assert.equal(app.done.length, isBack ? 1 : 0);
  });
}

test('somebody who was in no group stays outside', (t) => {
  const app = start(t, null);
  app.lose();
  app.hear(OUT);
  assert.deepEqual(app.done, []);
});

test('on the way back an update about something else is not taken for the answer', (t) => {
  const app = start(t);
  app.lose();
  app.hear(OUT);
  app.hear({ status: 'idle' });
  app.hear(LOBBY);
  assert.deepEqual(app.done.at(-1), ['channel', 'server', 'channel']);
});

test('a second break on the way back does not lose the place, and counts from the first one', (t) => {
  const app = start(t);
  app.lose();
  app.pass(9);
  app.hear(OUT);
  app.move(null);
  app.lose();
  app.hear(OUT);
  assert.equal(app.done.length, 2);
  app.lose();
  app.pass(2);
  app.hear(OUT);
  assert.equal(app.done.length, 2);
});

test('a group that does not let the user in is not asked again after the next break', (t) => {
  const app = start(t);
  app.lose();
  app.hear(OUT);
  app.move(null);
  app.pass(1);
  app.lose();
  app.hear(OUT);
  assert.equal(app.done.length, 1);
});

for (const [name, update] of [
  ['enters another group by hand', { currentServerId: 'other', currentChannelId: 'room' }],
  ['leaves on the way back', OUT],
]) {
  test(`somebody who ${name} is left alone`, (t) => {
    const app = start(t);
    app.lose();
    app.hear(OUT);
    app.hear(update);
    app.hear(LOBBY);
    app.hear(OUT);
    assert.deepEqual(app.done, [['server', 'server']]);
  });
}

test('who has opened an invitation link during the break goes there instead', (t) => {
  const app = start(t);
  app.lose();
  app.forget();
  app.hear(OUT);
  assert.deepEqual(app.done, []);
});

test('a link that comes on the way back changes nothing about it', (t) => {
  const app = start(t);
  app.lose();
  app.hear(OUT);
  app.forget();
  app.hear(LOBBY);
  assert.deepEqual(app.done.at(-1), ['channel', 'server', 'channel']);
});
