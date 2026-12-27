import { toStorageKey } from '@/main/web-store';

import { KEYS, testFontSizeConversion } from './font-size-cases.mjs';
import { openTab } from './web-page-stubs.mjs';

testFontSizeConversion(async (t, stored) => {
  t.mock.timers.reset();
  const tab = openTab(t);
  for (const [key, value] of Object.entries(stored)) localStorage.setItem(toStorageKey(key), JSON.stringify(value));
  const { main } = await tab.load('/auth');

  return {
    read: () => Object.fromEntries(KEYS.map((key) => [key, main.store.get(key)])),
    pickSize: main.setFontSize,
  };
});
