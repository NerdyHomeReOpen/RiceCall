import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import { openTab } from './web-page-stubs.mjs';

const { customThemes } = await import('@/main/custom-themes');
const popup = readFileSync(new URL('../src/components/views/popups/change-theme/index.tsx', import.meta.url), 'utf8');
const presetImages = [...popup.matchAll(/--header-image:url\('(\/skin\/[^']+\.jpg)'\)/g)].map((match) => match[1]);

const OTHER_IMAGES = [
  // The plain themes were gradients before they got their pictures.
  'linear-gradient(to bottom,#91b719,#729714)',
  "url('/skin/img_green.png')",
  'url(local-resource://custom_themes/theme-1767225600000.webp)',
  'url(https://ricecall.com/skin/img_love.webp)',
  'url(data:image/webp;base64,UklGRhoAAABXRUJQVlA4TA0AAAAvAAAAEAcQERGIiP4HAA==)',
];

const useBrowser = (userAgent) => Object.defineProperty(globalThis, 'navigator', { value: { userAgent, language: 'en-US' }, configurable: true });

// How each version of the App keeps the theme that the screens read back.
const versions = {
  desktop: async () => {
    useBrowser('Electron');
    window.ipcRenderer = {};
    return (theme) => void (window.ipcRenderer.getCurrentTheme = () => structuredClone(theme));
  },
  web: async (t) => {
    useBrowser('Chrome');
    const { main } = await openTab(t).load('/');

    // The facade loads the web version with require, which Node does not give an ES module.
    globalThis.require = () => main;

    return (theme) => localStorage.setItem('current-theme', JSON.stringify(theme));
  },
};

for (const [version, start] of Object.entries(versions)) {
  test(`${version}: a preset theme saved as WebP or SVG shows the picture of today, any other theme stays as it is`, async (t) => {
    const save = await start(t);

    const read = (headerImage) => {
      save({ headerImage, mainColor: '#aa7a52', secondaryColor: '#000' });
      const { headerImage: shown, ...colors } = customThemes.current.get();
      assert.deepEqual(colors, { mainColor: '#aa7a52', secondaryColor: '#000' });
      return shown;
    };

    assert.equal(presetImages.length, 12);

    for (const image of presetImages) {
      const name = image.slice(0, image.lastIndexOf('.'));

      for (const saved of ['webp', 'svg', 'jpg']) {
        assert.equal(read(`url(${name}.${saved})`), `url(${image})`);
        assert.equal(read(`url("${name}.${saved}")`), `url("${image}")`);
        assert.equal(read(`url('${name}.${saved}')`), `url('${image}')`);
      }
    }

    for (const image of OTHER_IMAGES) assert.equal(read(image), image);
    save(null);
    assert.equal(customThemes.current.get(), null);
  });
}
