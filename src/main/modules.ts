/* eslint-disable @typescript-eslint/no-require-imports -- Lazy CommonJS require avoids bundling web IPC handlers into Electron or renderer builds */
import type { IpcRendererHandlers } from '@/types/preload';

import { isRenderer, isWebVersion } from '@/utils/platform';

import type * as WebMain from './web';

let _ipcRenderer: typeof window.ipcRenderer | null = null;
let _webMain: IpcRendererHandlers | null = null;

export const modules = {
  // The web build implements the same handlers as the Electron preload bridge.
  get default(): IpcRendererHandlers {
    if (isRenderer()) {
      if (!_ipcRenderer) {
        _ipcRenderer = window.ipcRenderer;
      }

      return _ipcRenderer!;
    } else if (isWebVersion()) {
      if (!_webMain) {
        const webMain: typeof WebMain = require('@/main/web');
        _webMain = webMain;
      }

      return _webMain!;
    } else {
      throw new Error('Unsupported platform');
    }
  },
};
