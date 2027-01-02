import { getReadableColor, parseColor, tintColor, toRGBString } from '@/utils/color';
import type { RGB } from '@/utils/color';
import Logger from '@/utils/logger';

// The pictures and colours have the blue of this theme, so it shows them as they are.
const DEFAULT_MAIN_COLOR = 'rgb(0, 115, 198)';

// What follows the theme. The values, a picture or a colour each, are in :root of globals.css; a theme replaces them on <body>.
export const TINTED_VARIABLES = [
  '--text-tab-selected',
  '--tinted-setting-tabs',
  '--tinted-setting-tab-selected',
  '--tinted-list-item-hover',
  '--tinted-list-item-selected',
  '--tinted-friend-list',
  '--tinted-recent-list',
  '--tinted-add-group',
  '--tinted-add-friend',
  '--tinted-channel-chat',
  '--tinted-user-card-border',
  '--tinted-user-card-badges',
  '--tinted-user-card-nickname',
];

// The texts of the list, each with the colour it is on, which is the same in every theme.
const TEXT_BACKGROUNDS: Record<string, string> = { '--text-tab-selected': '--main-tab-selected' };

let latestTint = 0;

async function tintPicture(url: string, mainColor: RGB): Promise<string> {
  const image = new Image();
  image.src = url;
  await image.decode();
  const canvas = document.createElement('canvas');
  canvas.width = image.naturalWidth;
  canvas.height = image.naturalHeight;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('No canvas context');
  ctx.drawImage(image, 0, 0);
  const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height);

  for (let i = 0; i < pixels.data.length; i += 4) {
    const { r, g, b } = tintColor({ r: pixels.data[i], g: pixels.data[i + 1], b: pixels.data[i + 2] }, mainColor);
    pixels.data.set([r, g, b], i);
  }

  ctx.putImageData(pixels, 0, 0);
  return `url(${canvas.toDataURL()})`;
}

async function tintValue(name: string, mainColor: RGB, styles: CSSStyleDeclaration): Promise<string | null> {
  const value = styles.getPropertyValue(name).trim();
  const [, url] = value.match(/^url\(["']?([^"')]+)["']?\)$/) ?? [];
  if (url) return await tintPicture(url, mainColor);
  const color = parseColor(value);
  if (!color) return null;
  const tinted = tintColor(color, mainColor);
  const background = TEXT_BACKGROUNDS[name] ? parseColor(styles.getPropertyValue(TEXT_BACKGROUNDS[name])) : null;
  return toRGBString(background ? getReadableColor(tinted, background) : tinted);
}

export async function applyThemeTint(themeColor: string): Promise<void> {
  const tint = ++latestTint;
  const mainColor = parseColor(themeColor);
  const isTinted = !!mainColor && toRGBString(mainColor) !== DEFAULT_MAIN_COLOR;
  const styles = getComputedStyle(document.documentElement);

  const values = await Promise.all(
    TINTED_VARIABLES.map((name) =>
      isTinted
        ? tintValue(name, mainColor, styles).catch((e: unknown) => {
            new Logger('THEME').error(`Colouring ${name} failed: ${e instanceof Error ? e.message : String(e)}`);
            return null;
          })
        : null,
    ),
  );

  // Another theme was chosen while the pictures loaded.
  if (tint !== latestTint) return;

  TINTED_VARIABLES.forEach((name, i) => {
    const value = values[i];

    if (value) document.body.style.setProperty(name, value);
    else document.body.style.removeProperty(name);
  });
}
