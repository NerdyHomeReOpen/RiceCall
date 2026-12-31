import assert from 'node:assert/strict';
import { test } from 'node:test';

const { LoginPageDialog, toStorageKey, WebStore } = await import('@/main/web-store');
const KEBAB_CASE_PATTERN = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/;

const STORE_KEYS = [
  'accounts',
  'locale',
  'customThemes',
  'currentTheme',
  'isAutoLoginEnabled',
  'isAutoLaunchEnabled',
  'isAlwaysOnTop',
  'closeToTray',
  'isStatusAutoIdleEnabled',
  'statusAutoIdleMinutes',
  'isStatusAutoDndEnabled',
  'channelUIMode',
  'font',
  'fontSize',
  'isFontSizeConverted',
  'inputAudioDevice',
  'outputAudioDevice',
  'recordFormat',
  'recordSavePath',
  'isMixEffectEnabled',
  'mixEffectType',
  'isAutoMixSettingEnabled',
  'isEchoCancellationEnabled',
  'isNoiseCancellationEnabled',
  'isMicrophoneAmplificationEnabled',
  'isManualMixMode',
  'mixMode',
  'speakingMode',
  'defaultSpeakingKey',
  'disableMessageHistory',
  'hotKeyOpenMainWindow',
  'hotKeyScreenshot',
  'hotKeyIncreaseVolume',
  'hotKeyDecreaseVolume',
  'hotKeyToggleSpeaker',
  'hotKeyToggleMicrophone',
  'disableAllSoundEffect',
  'isEnterVoiceChannelSoundEnabled',
  'isLeaveVoiceChannelSoundEnabled',
  'isStartSpeakingSoundEnabled',
  'isStopSpeakingSoundEnabled',
  'isReceiveDirectMessageSoundEnabled',
  'isReceiveChannelMessageSoundEnabled',
  'isDisclaimerHidden',
  'isAutoCheckForUpdatesEnabled',
  'updateCheckInterval',
  'updateChannel',
  'pendingUpdateVersion',
  'mainWindowState',
  'env',
  'token',
  'autoLoginToken',
];

const DEFAULT_STORE_VALUES = {
  accounts: {},
  locale: 'zh-TW',
  customThemes: [],
  currentTheme: null,
  isAutoLoginEnabled: false,
  isAutoLaunchEnabled: false,
  isAlwaysOnTop: false,
  closeToTray: false,
  isStatusAutoIdleEnabled: false,
  statusAutoIdleMinutes: 10,
  isStatusAutoDndEnabled: false,
  channelUIMode: 'classic',
  font: '',
  fontSize: 12,
  isFontSizeConverted: false,
  inputAudioDevice: '',
  outputAudioDevice: '',
  recordFormat: 'wav',
  recordSavePath: '',
  isMixEffectEnabled: false,
  mixEffectType: '',
  isAutoMixSettingEnabled: false,
  isEchoCancellationEnabled: false,
  isNoiseCancellationEnabled: false,
  isMicrophoneAmplificationEnabled: false,
  isManualMixMode: false,
  mixMode: 'all',
  speakingMode: 'auto',
  defaultSpeakingKey: '',
  disableMessageHistory: true,
  hotKeyOpenMainWindow: '',
  hotKeyScreenshot: '',
  hotKeyIncreaseVolume: '',
  hotKeyDecreaseVolume: '',
  hotKeyToggleSpeaker: '',
  hotKeyToggleMicrophone: '',
  disableAllSoundEffect: false,
  isEnterVoiceChannelSoundEnabled: true,
  isLeaveVoiceChannelSoundEnabled: true,
  isStartSpeakingSoundEnabled: true,
  isStopSpeakingSoundEnabled: true,
  isReceiveDirectMessageSoundEnabled: true,
  isReceiveChannelMessageSoundEnabled: true,
  isDisclaimerHidden: false,
  isAutoCheckForUpdatesEnabled: true,
  updateCheckInterval: 60000,
  updateChannel: 'latest',
  pendingUpdateVersion: null,
  mainWindowState: null,
  env: 'prod',
  token: '',
  autoLoginToken: '',
};

function createMemoryStorage(initial = {}) {
  const map = new Map(Object.entries(initial));

  return {
    getItem(key) {
      return map.has(key) ? map.get(key) : null;
    },
    setItem(key, value) {
      map.set(key, value);
    },
    removeItem(key) {
      map.delete(key);
    },
  };
}

test('toStorageKey converts all 52 store keys to unique kebab-case strings', () => {
  assert.equal(STORE_KEYS.length, 52);
  const mapped = STORE_KEYS.map((key) => toStorageKey(key));

  for (const storageKey of mapped) {
    assert.match(storageKey, KEBAB_CASE_PATTERN);
  }

  assert.equal(new Set(mapped).size, STORE_KEYS.length);
  assert.equal(toStorageKey('channelUIMode'), 'channel-ui-mode');
  assert.equal(toStorageKey('isAutoLoginEnabled'), 'is-auto-login-enabled');
  assert.equal(toStorageKey('hotKeyOpenMainWindow'), 'hot-key-open-main-window');
  assert.equal(toStorageKey('token'), 'token');
  assert.equal(toStorageKey('env'), 'env');
});

test('WebStore reads and writes values under kebab-case keys without legacy fallback', () => {
  const storage = createMemoryStorage({
    'channelUIMode': '"three-line"',
    'is-always-on-top': 'undefined',
    'font-size': 'null',
    'current-theme': 'null',
    'token': 'raw-token-value',
  });

  const webStore = new WebStore({ defaults: DEFAULT_STORE_VALUES, storage });
  webStore.set('channelUIMode', 'auto');
  assert.equal(storage.getItem('channel-ui-mode'), '"auto"');
  assert.equal(storage.getItem('channelUIMode'), '"three-line"');
  assert.equal(webStore.get('channelUIMode'), 'auto');
  assert.equal(webStore.get('isAutoLoginEnabled'), false);
  assert.equal(webStore.get('isAlwaysOnTop'), false);
  assert.equal(webStore.get('fontSize'), 12);
  assert.equal(webStore.get('currentTheme'), null);
  assert.equal(webStore.get('token'), 'raw-token-value');
});

const SUSPENDED = { type: 'dialogAlert', data: { message: 'message:account-suspended', parameter: {} } };

// Each instance stands for one page load; the storage is what the tab keeps between them.
function openPage({ isLeaving = false } = {}) {
  return Object.assign(new LoginPageDialog(), { isLeaving });
}

test('a dialog kept while leaving for the login page is taken there once', () => {
  const storage = createMemoryStorage();
  assert.equal(openPage().isKept(storage), false);
  openPage({ isLeaving: true }).keep(SUSPENDED, storage);
  assert.equal(openPage().isKept(storage), true);
  assert.deepEqual(openPage().take(storage), SUSPENDED);
  assert.equal(openPage().isKept(storage), false);
  assert.equal(openPage().take(storage), null);
});

test('the page being left does not take the dialog kept for the login page', () => {
  const storage = createMemoryStorage();
  const leavingPage = openPage({ isLeaving: true });
  leavingPage.keep(SUSPENDED, storage);
  assert.equal(leavingPage.take(storage), null);
  assert.deepEqual(openPage().take(storage), SUSPENDED);
});

const STORED_KEY = 'login-page-dialog';

function captureErrors(t) {
  const logged = [];
  t.mock.method(console, 'error', (...lines) => logged.push(lines.join(' ')));
  return logged;
}

for (const value of [
  'private-text',
  '"private-text"',
  'null',
  '[]',
  '{"type":"private-text","data":{"message":"m","parameter":{}}}',
  '{"type":"dialogError"}',
  '{"type":"dialogError","data":{"message":1}}',
]) {
  test(`a stored value that is not a dialog is dropped: ${value}`, (t) => {
    const logged = captureErrors(t);
    const storage = createMemoryStorage({ [STORED_KEY]: value });
    assert.equal(openPage().take(storage), null);
    assert.equal(storage.getItem(STORED_KEY), null);
    assert.equal(logged.length, 1);
    assert.doesNotMatch(logged[0], /private/);
  });
}

const throwBlocked = () => {
  throw new DOMException('Access is denied', 'SecurityError');
};

test('storage that throws neither breaks the page being left nor the login page', (t) => {
  const logged = captureErrors(t);
  const storage = { getItem: throwBlocked, setItem: throwBlocked, removeItem: throwBlocked };
  openPage({ isLeaving: true }).keep(SUSPENDED, storage);
  assert.equal(openPage().isKept(storage), false);
  assert.equal(openPage().take(storage), null);
  assert.equal(logged.length, 3);
});

// A browser that blocks site data throws as soon as sessionStorage is read.
test('sessionStorage that cannot be read breaks neither page', (t) => {
  const logged = captureErrors(t);
  const original = Object.getOwnPropertyDescriptor(globalThis, 'sessionStorage');
  Object.defineProperty(globalThis, 'sessionStorage', { get: throwBlocked, configurable: true });
  t.after(() => (original ? Object.defineProperty(globalThis, 'sessionStorage', original) : delete globalThis.sessionStorage));
  openPage({ isLeaving: true }).keep(SUSPENDED);
  assert.equal(openPage().isKept(), false);
  assert.equal(openPage().take(), null);
  assert.equal(logged.length, 3);
});
