import fs from 'fs';
import path from 'path';

const THEME_IMAGE_DIRECTORY = 'custom_themes';

// Returns the address the stored theme keeps, so the directory and file name cannot change without migrating the saved themes.
export function saveThemeImage(userDataPath: string, image: ArrayBuffer): string {
  const directoryPath = path.join(userDataPath, THEME_IMAGE_DIRECTORY);
  const fileName = `theme-${Date.now()}.webp`;
  fs.mkdirSync(directoryPath, { recursive: true });
  fs.writeFileSync(path.join(directoryPath, fileName), Buffer.from(image));
  return `local-resource://${THEME_IMAGE_DIRECTORY}/${fileName}`;
}
