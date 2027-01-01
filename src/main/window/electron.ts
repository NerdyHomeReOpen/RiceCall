import { BrowserWindow, ipcMain } from 'electron';

// On macOS the button in the header fills the screen instead.
export function isWindowMaximized(window: BrowserWindow): boolean {
  return process.platform === 'darwin' ? window.isFullScreen() : window.isMaximized();
}

export function maximizeWindow(window: BrowserWindow): void {
  if (process.platform === 'darwin') {
    window.setFullScreen(true);
    return;
  }

  window.maximize();
  window.webContents.send('maximize');
}

function unmaximizeWindow(window: BrowserWindow): void {
  if (process.platform === 'darwin') {
    window.setFullScreen(false);
    return;
  }

  window.unmaximize();
  window.webContents.send('unmaximize');
}

// macOS fills the screen a moment after it was asked to, and also sends maximize for a window that was only enlarged.
export function reportMaximizedState(window: BrowserWindow): void {
  const sendMaximize = () => window.webContents.send('maximize');
  const sendUnmaximize = () => window.webContents.send('unmaximize');

  if (process.platform === 'darwin') {
    window.on('enter-full-screen', sendMaximize);
    window.on('leave-full-screen', sendUnmaximize);
    return;
  }

  window.on('maximize', sendMaximize);
  window.on('unmaximize', sendUnmaximize);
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
    unmaximizeWindow(window);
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
