// The page says that it has drawn something once its first picture is there.
import assert from 'node:assert/strict';
import { test } from 'node:test';

const { afterFirstPaint } = await import('@/utils/first-paint');

// A browser that reports its pictures when the test says so.
function start(t) {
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

  let runs = 0;
  const cancel = afterFirstPaint(() => void runs++);
  return { cancel, runs: () => runs, wait: (ms) => t.mock.timers.tick(ms), report: (name) => [...observers].forEach((observer) => observer.report(name)) };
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

test('a page that is gone says nothing', (t) => {
  const page = start(t);
  page.cancel();
  page.report('first-contentful-paint');
  page.wait(1_000);
  assert.equal(page.runs(), 0);
});
