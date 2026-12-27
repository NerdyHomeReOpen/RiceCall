import type * as Types from '@/types';

import { modules } from '@/main/modules';

// The preset pictures were WebP files from 0.3.10 and SVG files from 0.3.20 to 0.5.1. A theme saved then still names that file, which is a JPG now.
const OLD_PRESET_IMAGE_PATTERN = /(url\(["']?\/skin\/[^"')]+)\.(?:webp|svg)/;

function withCurrentPresetImage(theme: Types.Theme): Types.Theme {
  return { ...theme, headerImage: theme.headerImage.replace(OLD_PRESET_IMAGE_PATTERN, '$1.jpg') };
}

export const customThemes = {
  get: (): Types.Theme[] => {
    return modules.default.getCustomThemes();
  },
  add: (theme: Types.Theme): void => {
    modules.default.addCustomTheme(theme);
  },
  delete: (index: number): void => {
    modules.default.deleteCustomTheme(index);
  },
  onUpdate: (callback: (themes: Types.Theme[]) => void): (() => void) => {
    return modules.default.listen('custom-themes', callback);
  },
  saveImage: async (image: Uint8Array): Promise<string | null> => {
    return await modules.default.saveImage(image);
  },
  current: {
    get: (): Types.Theme | null => {
      const theme = modules.default.getCurrentTheme();
      return theme && withCurrentPresetImage(theme);
    },
    set: (theme: Types.Theme | null): void => {
      modules.default.setCurrentTheme(theme);
    },
    onUpdate: (callback: (theme: Types.Theme | null) => void): (() => void) => {
      return modules.default.listen('current-theme', callback);
    },
  },
};
