export type RGB = { r: number; g: number; b: number };

const MAX_RECENT_COLORS = 8;
const MIN_TITLE_CONTRAST = 3;
const MIN_TEXT_CONTRAST = 3;
const PALETTE_IMAGE_URL = '/skin_palette.png';

let paletteCanvas: Promise<CanvasRenderingContext2D> | null = null;

function norm(v: number): number {
  return Math.min(255, Math.max(0, v)) / 255;
}

function srgbToLinear(c: number): number {
  return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

function linearToSrgb(c: number): number {
  return c <= 0.0031308 ? c * 12.92 : 1.055 * Math.pow(c, 1 / 2.4) - 0.055;
}

function luminance(rLin: number, gLin: number, bLin: number): number {
  return 0.2126 * rLin + 0.7152 * gLin + 0.0722 * bLin;
}

function loadPaletteCanvas(): Promise<CanvasRenderingContext2D> {
  paletteCanvas ??= new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.src = PALETTE_IMAGE_URL;

    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = img.naturalWidth;
      canvas.height = img.naturalHeight;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (!ctx) return reject(new Error('No canvas context'));
      ctx.drawImage(img, 0, 0);
      resolve(ctx);
    };

    img.onerror = reject;
  });

  return paletteCanvas;
}

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('The image could not be loaded'));
    img.src = url;
  });
}

export function contrastWithWhite({ r, g, b }: RGB): number {
  const R = srgbToLinear(norm(r));
  const G = srgbToLinear(norm(g));
  const B = srgbToLinear(norm(b));
  const L = luminance(R, G, B);
  return 1.05 / (L + 0.05);
}

export function isTooWhite(rgb: RGB, minContrast = 3): boolean {
  return contrastWithWhite(rgb) < minContrast;
}

export function getVisibleColor({ r, g, b }: RGB, minContrast = 3): RGB {
  const R = srgbToLinear(norm(r));
  const G = srgbToLinear(norm(g));
  const B = srgbToLinear(norm(b));
  const L = luminance(R, G, B);
  const Lmax = 1.05 / minContrast - 0.05;
  if (L <= Lmax) return { r, g, b };
  const scale = Lmax / L;
  const R2 = Math.max(0, Math.min(1, R * scale));
  const G2 = Math.max(0, Math.min(1, G * scale));
  const B2 = Math.max(0, Math.min(1, B * scale));
  const to8bit = (x: number) => Math.round(Math.max(0, Math.min(1, linearToSrgb(x))) * 255);
  const out: RGB = { r: to8bit(R2), g: to8bit(G2), b: to8bit(B2) };
  return out;
}

// A text on a light colour other than white. It becomes darker only if it could not be read, and then a little more than needed, since rounding can make it lighter again.
export function getReadableColor(color: RGB, background: RGB): RGB {
  const minContrast = MIN_TEXT_CONTRAST * contrastWithWhite(background);
  return isTooWhite(color, minContrast) ? getVisibleColor(color, minContrast * 1.01) : color;
}

export function getContrastColor({ r, g, b }: RGB): RGB {
  return isTooWhite({ r, g, b }) ? { r: 0, g: 0, b: 0 } : { r: 255, g: 255, b: 255 };
}

// Reads the two ways in which a theme writes a colour: #rrggbb (or #rgb) and rgb(r, g, b).
export function parseColor(color: string): RGB | null {
  const [, hex] = color.trim().match(/^#([\da-f]{3}|[\da-f]{6})$/i) ?? [];

  if (hex) {
    const digits = hex.length === 3 ? [...hex].map((digit) => digit + digit).join('') : hex;
    const value = parseInt(digits, 16);
    return { r: value >> 16, g: (value >> 8) & 0xff, b: value & 0xff };
  }

  const [, r, g, b] = color.trim().match(/^rgb\((\d+), *(\d+), *(\d+)\)$/) ?? [];
  return r ? { r: Number(r), g: Number(g), b: Number(b) } : null;
}

// The title of a window is black, and white only where black would be too hard to read on the main colour.
export function getTitleColor(mainColor: string): string {
  const color = parseColor(mainColor);
  if (!color) return '#000000';
  const contrastWithBlack = (luminance(srgbToLinear(norm(color.r)), srgbToLinear(norm(color.g)), srgbToLinear(norm(color.b))) + 0.05) / 0.05;
  return contrastWithBlack < MIN_TITLE_CONTRAST ? '#ffffff' : '#000000';
}

// The tabs of the title bar have the colour of the theme, black or white, and the other one only where that would be too hard to read on the main colour.
export function getTabColor(tabColor: string, mainColor: string): string {
  const text = parseColor(tabColor);
  const background = parseColor(mainColor);
  if (!text || !background) return tabColor;
  const contrasts = [contrastWithWhite(text), contrastWithWhite(background)];
  const contrast = Math.max(...contrasts) / Math.min(...contrasts);
  return contrast < MIN_TITLE_CONTRAST ? toRGBString(getContrastColor(background)) : tabColor;
}

// Gives a colour the hue and the saturation of the main colour (as in HSL) and leaves it as light as it was, so a grey becomes coloured too.
export function tintColor({ r, g, b }: RGB, mainColor: RGB): RGB {
  const channels = [mainColor.r, mainColor.g, mainColor.b];
  const mainSum = Math.min(...channels) + Math.max(...channels);
  const mainRange = Math.max(...channels) - Math.min(...channels);
  const sum = Math.min(r, g, b) + Math.max(r, g, b);

  const tintChannel = (channel: number) => {
    // The main colour at a lightness of 50%, from 0 to 1. Every other lightness lies on a straight line from it to black or to white.
    const middle = mainRange === 0 ? 0.5 : 0.5 + (channel - mainSum / 2) / (255 - Math.abs(mainSum - 255));

    return Math.round(sum <= 255 ? sum * middle : 255 - (510 - sum) * (1 - middle));
  };

  return { r: tintChannel(mainColor.r), g: tintChannel(mainColor.g), b: tintChannel(mainColor.b) };
}

// The colour that most pixels of a picture have. It is read from the picture itself and not from the address it is saved under, which needs no permission.
export async function getDominantColor(picture: Uint8Array): Promise<RGB> {
  const url = URL.createObjectURL(new Blob([picture as unknown as ArrayBuffer]));

  try {
    const img = await loadImage(url);
    const canvas = document.createElement('canvas');
    canvas.width = img.width;
    canvas.height = img.height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('No canvas context');
    ctx.drawImage(img, 0, 0);
    const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const data = imageData.data;
    const colorCount: Record<string, number> = {};

    for (let i = 0; i < data.length; i += 4) {
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      const key = `${r},${g},${b}`;
      colorCount[key] = (colorCount[key] || 0) + 1;
    }

    const dominant = Object.entries(colorCount).sort((a, b) => b[1] - a[1])[0][0];
    const [r, g, b] = dominant.split(',').map(Number);
    return { r, g, b };
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function toRGBString({ r, g, b }: RGB): string {
  return `rgb(${r}, ${g}, ${b})`;
}

export function toHexString({ r, g, b }: RGB): string {
  return `#${[r, g, b].map((channel) => channel.toString(16).padStart(2, '0')).join('')}`;
}

export function addRecentColor(colors: string[], color: string): string[] {
  const picked = color.toLowerCase();
  return [picked, ...colors.filter((c) => c !== picked)].slice(0, MAX_RECENT_COLORS);
}

export async function getPaletteColor(x: number, y: number, width: number, height: number): Promise<RGB> {
  const ctx = await loadPaletteCanvas();
  const px = Math.max(0, Math.min(Math.floor((x / width) * ctx.canvas.width), ctx.canvas.width - 1));
  const py = Math.max(0, Math.min(Math.floor((y / height) * ctx.canvas.height), ctx.canvas.height - 1));
  const [r, g, b] = ctx.getImageData(px, py, 1, 1).data;
  return { r, g, b };
}
