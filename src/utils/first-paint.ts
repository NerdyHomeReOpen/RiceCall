// Longer than a window takes, also one with much in it. A picture that is never reported must not keep the window away for long.
const LIMIT_MS = 500;

// Runs the callback once the first picture of the page is there. Animation frames would say so too early, because they begin before the picture is ready.
// The browser reports it for a window that is still hidden as well. Gives what cancels it.
export function afterFirstPaint(callback: () => void): () => void {
  const observer = new PerformanceObserver((list) => {
    if (list.getEntriesByName('first-contentful-paint').length > 0) finish();
  });

  const cancel = (): void => {
    observer.disconnect();
    clearTimeout(timer);
  };

  const finish = (): void => {
    cancel();
    callback();
  };

  const timer = setTimeout(finish, LIMIT_MS);
  observer.observe({ type: 'paint', buffered: true });
  return cancel;
}
