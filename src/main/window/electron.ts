import { BrowserWindow, ipcMain } from 'electron';

// On macOS the button in the header fills the screen instead.
export function isWindowMaximized(window: BrowserWindow): boolean {
  return process.platform === 'darwin' ? window.isFullScreen() : window.isMaximized();
}

export function maximizeWindow(window: BrowserWindow): void {
  if (process.platform === 'darwin') window.setFullScreen(true);
  else window.maximize();

  window.webContents.send('maximize');
}

export function registerWindowHandlers(): void {
  ipcMain.on('window-control-minimize', (event) => {
    const window = BrowserWindow.fromWebContents(event.sender);
    if (!window) return;
    window.minimize();
  });

  ipcMain.on('window-control-maximize', (event) => {
    const window = BrowserWindow.fromWebContents(event.sender);
    if (!window) return;
    maximizeWindow(window);
  });

  ipcMain.on('window-control-unmaximize', (event) => {
    const window = BrowserWindow.fromWebContents(event.sender);
    if (!window) return;

    if (process.platform === 'darwin') {
      window.setFullScreen(false);
    } else {
      window.unmaximize();
    }

    window.webContents.send('unmaximize');
  });

  ipcMain.on('get-is-window-maximized', (event) => {
    const window = BrowserWindow.fromWebContents(event.sender);
    event.returnValue = !!window && isWindowMaximized(window);
  });

  ipcMain.on('window-control-close', (event) => {
    const window = BrowserWindow.fromWebContents(event.sender);
    if (!window) return;
    window.close();
  });
}
