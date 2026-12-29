import fs from 'fs';
import path from 'path';
import { app, ipcMain } from 'electron';
import i18next from 'i18next';

import type { ApiResult } from '@/shared/http';

import type * as Types from '@/types';

import { startI18n } from '@/utils/i18n';
import Logger from '@/utils/logger';

import { store } from '@/main/electron';

import type { LocaleStorage } from './locale-files';
import { LocaleFiles } from './locale-files';

const FILE_EXTENSION = '.dat';

class DiskStorage implements LocaleStorage {
  constructor(private directory: string) {}

  getItem(key: string): string | null {
    try {
      return fs.readFileSync(this.getPath(key), 'utf-8');
    } catch {
      return null;
    }
  }

  setItem(key: string, value: string): void {
    fs.mkdirSync(this.directory, { recursive: true });
    fs.writeFileSync(this.getPath(key), value, 'utf-8');
  }

  removeItem(key: string): void {
    try {
      fs.unlinkSync(this.getPath(key));
    } catch (e) {
      new Logger('I18N').warn(`Storage delete failed: ${e instanceof Error ? e.message : String(e)}`);
    }
  }

  keys(): string[] {
    try {
      const files = fs.readdirSync(this.directory).filter((file) => file.endsWith(FILE_EXTENSION));
      return files.map((file) => decodeURIComponent(file.slice(0, -FILE_EXTENSION.length)));
    } catch {
      return [];
    }
  }

  private getPath(key: string): string {
    return path.join(this.directory, encodeURIComponent(key) + FILE_EXTENSION);
  }
}

let localeFiles: LocaleFiles | null = null;

// The folder depends on the profile, which is set after this file is loaded.
async function readStrings(request: Types.StringsRequest): Promise<ApiResult<Types.LocaleStrings>> {
  localeFiles ??= new LocaleFiles(new DiskStorage(path.join(app.getPath('userData'), 'i18n-cache')));
  return await localeFiles.read(request);
}

// The strings of the main process itself, for example those of the tray.
export async function loadMainLocale(): Promise<void> {
  await startI18n(store.get('locale'), readStrings);
}

export async function changeMainLocale(locale: Types.Locale): Promise<void> {
  await i18next.changeLanguage(locale);
}

export function registerI18nHandlers(): void {
  ipcMain.handle('fetch-strings', async (_, request: Types.StringsRequest) => {
    return await readStrings(request);
  });
}
