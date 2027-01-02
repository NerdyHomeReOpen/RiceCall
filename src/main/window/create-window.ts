import { BrowserWindow } from 'electron';
import type { BrowserWindowConstructorOptions } from 'electron';

import { APP_ICON, IS_DEVELOPMENT, PRELOAD_PATH, store } from '@/main/electron';
import { openInBrowser } from '@/main/window/open-in-browser';

// Every window comes from here, so that none shows a page with more rights than the others.
export function createWindow(options: Omit<BrowserWindowConstructorOptions, 'webPreferences'>): BrowserWindow {
  const window = new BrowserWindow({
    // On a lower level it would stay behind the other windows of the App, wherever the user clicks.
    alwaysOnTop: store.get('isAlwaysOnTop'),
    thickFrame: true,
    titleBarStyle: 'hidden',
    fullscreen: false,
    hasShadow: true,
    icon: APP_ICON,
    show: false,
    trafficLightPosition: { x: -100, y: -100 },
    ...options,
    webPreferences: {
      devTools: IS_DEVELOPMENT,
      nodeIntegration: false,
      contextIsolation: true,
      preload: PRELOAD_PATH,
      backgroundThrottling: false,
    },
  });

  window.on('focus', () => window.flashFrame(false));
  window.webContents.on('did-finish-load', () => window.webContents.navigationHistory.clear());

  window.webContents.setWindowOpenHandler(({ url }) => {
    openInBrowser(url);
    return { action: 'deny' };
  });

  return window;
}
