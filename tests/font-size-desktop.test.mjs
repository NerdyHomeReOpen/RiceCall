import { KEYS, testFontSizeConversion } from './font-size-cases.mjs';
import { startApp } from './main-process-stubs.mjs';

testFontSizeConversion(async (t, stored) => {
  t.mock.timers.reset();
  const app = await startApp(t, { stored });

  return {
    read: () => Object.fromEntries(KEYS.map((key) => [key, app.stored(key)])),
    pickSize: (size) => app.ipc.emit('set-font-size', {}, size),
  };
});
