import type * as Types from '@/types';

import Logger from '@/utils/logger';

import { store, eventEmitter } from '@/main/web';

export function getCustomThemes(): Types.Theme[] {
  const customThemes = store.get('customThemes');
  return Array.from({ length: 7 }, (_, i) => customThemes[i] ?? {});
}

export function addCustomTheme(theme: Types.Theme): void {
  const customThemes = store.get('customThemes');
  customThemes.unshift(theme);
  store.set('customThemes', customThemes);

  eventEmitter.emit(
    'custom-themes',
    Array.from({ length: 7 }, (_, i) => customThemes[i] ?? {}),
  );
}

export function deleteCustomTheme(index: number): void {
  const customThemes = store.get('customThemes');
  customThemes.splice(index, 1);
  store.set('customThemes', customThemes);

  eventEmitter.emit(
    'custom-themes',
    Array.from({ length: 7 }, (_, i) => customThemes[i] ?? {}),
  );
}

export function getCurrentTheme(): Types.Theme | null {
  return store.get('currentTheme');
}

export function setCurrentTheme(theme: Types.Theme | null): void {
  store.set('currentTheme', theme);
  eventEmitter.emit('current-theme', theme);
}

export async function saveImage(image: Uint8Array): Promise<string | null> {
  return new Promise<string | null>((resolve) => {
    try {
      const blob = new Blob([image as unknown as ArrayBuffer]);
      const reader = new FileReader();

      reader.onloadend = () => {
        new Logger('CUSTOM_THEMES').info(`Saved image (${image.byteLength} bytes)`);
        resolve(reader.result as string);
      };

      reader.onerror = () => {
        new Logger('CUSTOM_THEMES').error('Saving the image failed: the browser could not read it');
        resolve(null);
      };

      reader.readAsDataURL(blob);
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e);
      new Logger('CUSTOM_THEMES').error(`Saving the image failed: ${message}`);
      resolve(null);
    }
  });
}
