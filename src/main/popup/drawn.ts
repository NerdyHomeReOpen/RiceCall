import type { BrowserWindow, WebContents } from 'electron';

// A page that fails says nothing, and a click must not remain without a window. A layout is drawn well before that, also on a slow computer.
const DRAWN_LIMIT_MS = 2_000;

type Wait = { drawn: Promise<void>; end: () => void };

const waits = new WeakMap<WebContents, Wait>();

// Resolves once the page of a small window has drawn its layout, at once if it has before. Counts from the first call, when the window is made.
export async function waitUntilDrawn({ webContents }: BrowserWindow): Promise<void> {
  let wait = waits.get(webContents);

  if (!wait) {
    let end = () => {};

    const drawn = new Promise<void>((resolve) => {
      const timer = setTimeout(resolve, DRAWN_LIMIT_MS);

      end = () => {
        clearTimeout(timer);
        resolve();
      };
    });

    wait = { drawn, end };
    waits.set(webContents, wait);
  }

  await wait.drawn;
}

export function tellDrawn(webContents: WebContents): void {
  waits.get(webContents)?.end();
}
