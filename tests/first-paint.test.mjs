// The page says that it has drawn something once its first picture is there.
import assert from 'node:assert/strict';
import { test } from 'node:test';

const { afterFirstPaint } = await import('@/utils/first-paint');

// A browser that gives its frames and reports its pictures when the test says so.
function start(t, { isDrawing = true } = {}) {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const observers = new Set();

  t.mock.property(
    globalThis,
    'PerformanceObserver',
    class {
      constructor(callback) {
        this.report = (name) => callback({ getEntriesByName: (wanted) => (wanted === name ? [{ name }] : []) });
      }

      observe(options) {
        // A picture from before the question is reported too.
        assert.deepEqual(options, { type: 'paint', buffered: true });

        observers.add(this);
      }

      disconnect() {
        observers.delete(this);
      }
    },
  );

  const frames = new Map();
  globalThis.requestAnimationFrame = (callback) => frames.set(frames.size + 1, callback).size;
  globalThis.cancelAnimationFrame = (id) => void frames.delete(id);

  const draw = () => {
    const waiting = [...frames.values()];
    frames.clear();
    waiting.forEach((callback) => callback(0));
  };

  let runs = 0;
  const cancel = afterFirstPaint(() => void runs++);
  if (isDrawing) draw();
  return { cancel, draw, countFrames: () => frames.size, runs: () => runs, wait: (ms) => t.mock.timers.tick(ms), report: (name) => [...observers].forEach((observer) => observer.report(name)) };
}

test('it waits for the picture with something in it, and runs once', (t) => {
  const page = start(t);
  page.report('first-paint');
  assert.equal(page.runs(), 0);
  page.report('first-contentful-paint');
  assert.equal(page.runs(), 1);
  page.report('first-contentful-paint');
  page.wait(1_000);
  assert.equal(page.runs(), 1);
});

test('a page whose picture is never reported does not wait for long', (t) => {
  const page = start(t);
  page.wait(499);
  assert.equal(page.runs(), 0);
  page.wait(1);
  assert.equal(page.runs(), 1);
  page.report('first-contentful-paint');
  assert.equal(page.runs(), 1);
});

test('a page that gets no frame is not waited for, since it draws only once its window is shown', (t) => {
  const page = start(t, { isDrawing: false });
  page.wait(49);
  assert.equal(page.runs(), 0);
  page.wait(1);
  assert.equal(page.runs(), 1);
  page.draw();
  page.report('first-contentful-paint');
  page.wait(1_000);
  assert.equal(page.runs(), 1);
});

test('a page whose first frame comes late is waited for like any other', (t) => {
  const page = start(t, { isDrawing: false });
  page.wait(40);
  page.draw();
  page.wait(400);
  assert.equal(page.runs(), 0);
  page.report('first-contentful-paint');
  assert.equal(page.runs(), 1);
});

for (const isDrawing of [true, false]) {
  test(`a page that is gone says nothing, ${isDrawing ? 'after' : 'before'} its first frame`, (t) => {
    const page = start(t, { isDrawing });
    page.cancel();
    assert.equal(page.countFrames(), 0);
    page.report('first-contentful-paint');
    page.wait(1_000);
    assert.equal(page.runs(), 0);
  });
}
