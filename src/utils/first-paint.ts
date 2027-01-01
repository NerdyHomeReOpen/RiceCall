// Longer than a window takes, also one with much in it. A picture that is never reported must not keep the window away for long.
const LIMIT_MS = 500;

// On Windows a page gets no frames before its window is shown, so waiting for its picture would only take time. Elsewhere the first frame comes well within this.
const FRAME_LIMIT_MS = 50;

// Runs the callback once the first picture of the page is there. Animation frames would say so too early, because they begin before the picture is ready.
// Where the page of a hidden window is drawn, the browser reports it for that one as well. Gives what cancels it.
export function afterFirstPaint(callback: () => void): () => void {
  const observer = new PerformanceObserver((list) => {
    if (list.getEntriesByName('first-contentful-paint').length > 0) finish();
  });

  const cancel = (): void => {
    observer.disconnect();
    cancelAnimationFrame(frame);
    clearTimeout(frameTimer);
    clearTimeout(timer);
  };

  const finish = (): void => {
    cancel();
    callback();
  };

  const timer = setTimeout(finish, LIMIT_MS);
  const frameTimer = setTimeout(finish, FRAME_LIMIT_MS);
  const frame = requestAnimationFrame(() => clearTimeout(frameTimer));
  observer.observe({ type: 'paint', buffered: true });
  return cancel;
}
