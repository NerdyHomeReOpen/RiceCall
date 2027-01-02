// Runs the real WebRTC provider in Node: the browser parts it touches are replaced, the effects and the store are the App's own.
import { registerHooks } from 'node:module';
import { act, createElement } from 'react';

// Only the transport begins and ends the own voice. What the provider gives it is kept, so that a test can do the same without a server.
const TRANSPORT = new URL('../src/hooks/web-rtc/useSFUTransport.ts', import.meta.url).href;

const WRAPPED_TRANSPORT = `
  import { useSFUTransport as useTransport } from '${TRANSPORT}';
  export const useSFUTransport = (refs, actions) => { globalThis.transportActions = actions; return useTransport(refs, actions); };
`;

registerHooks({
  resolve: (specifier, context, nextResolve) =>
    specifier === '@/hooks/web-rtc/useSFUTransport' && context.parentURL?.includes('/providers/WebRTC')
      ? { url: 'wrapped:transport', format: 'module', shortCircuit: true }
      : nextResolve(specifier, context),
  load: (url, context, nextLoad) => (url === 'wrapped:transport' ? { format: 'module', source: WRAPPED_TRANSPORT, shortCircuit: true } : nextLoad(url, context)),
});

const noop = () => {};
const settings = { getInputAudioDevice: '', getOutputAudioDevice: '', getSpeakingMode: 'auto' };
const listeners = new Map();
const gains = [];

// What the App made of the sound of the browser: every node, what the audio thread reports to, and every player with its device.
export const sound = { nodes: [], worklets: [], players: [], samples: 128, failure: null };

let stored = {};

const localStorage = {
  getItem: (key) => stored[key] ?? null,
  setItem: (key, value) => void (stored[key] = String(value)),
  removeItem: (key) => void delete stored[key],
};

// Getters answer from settings, listeners can be called by a test, and every other method only has to exist.
const ipcRenderer = new Proxy(
  {
    listen: (channel, callback) => {
      listeners.set(channel, (listeners.get(channel) ?? new Set()).add(callback));
      return () => listeners.get(channel).delete(callback);
    },
  },
  { get: (target, name) => target[name] ?? (() => settings[name]) },
);

class AudioNodeStub {
  stream = { getAudioTracks: () => [{}] };
  targets = new Set();

  constructor() {
    sound.nodes.push(this);
  }

  connect = (target) => void this.targets.add(target);
  disconnect = () => void this.targets.clear();
  getByteTimeDomainData = (data) => void data.fill(sound.samples);
}

class AudioWorkletNodeStub extends AudioNodeStub {
  port = { onmessage: null };

  constructor(context, name) {
    super();
    this.name = name;
    sound.worklets.push(this);
  }
}

class AudioContextStub {
  sampleRate = 48000;
  audioWorklet = { addModule: async () => {} };
  close = async () => {};
  createAnalyser = () => new AudioNodeStub();
  createMediaStreamDestination = () => new AudioNodeStub();

  createMediaStreamSource(stream) {
    return Object.assign(new AudioNodeStub(), { source: stream });
  }

  createGain = () => {
    const node = Object.assign(new AudioNodeStub(), { gain: { value: 1 } });
    gains.push(node.gain);
    return node;
  };
}

class AudioStub {
  style = {};

  play = async () => {
    if (sound.failure) throw sound.failure;
  };

  pause = noop;
  remove = noop;

  constructor(source = 'voice') {
    this.source = source;
    sound.players.push(this);
  }

  setSinkId = async (deviceId) => void (this.deviceId = deviceId);
}

const document = { nodeType: 9, addEventListener: noop, removeEventListener: noop, body: { appendChild: noop } };

const window = {
  document,
  ipcRenderer,
  localStorage,
  electronLog: { info: noop, warn: noop, error: noop },
  location: { href: 'http://localhost/' },
  addEventListener: noop,
  removeEventListener: noop,
  HTMLIFrameElement: class {},
};

document.defaultView = window;

const globals = {
  window,
  document,
  localStorage,
  navigator: { userAgent: 'Chrome/142.0.0.0 Electron/39.0.0', mediaDevices: { getUserMedia: async () => ({ getTracks: () => [], getAudioTracks: () => [] }) } },
  AudioContext: AudioContextStub,
  AudioWorkletNode: AudioWorkletNodeStub,
  Audio: AudioStub,
  requestAnimationFrame: () => 1,
  cancelAnimationFrame: noop,
  IS_REACT_ACT_ENVIRONMENT: true,
};

for (const [name, value] of Object.entries(globals)) Object.defineProperty(globalThis, name, { value, configurable: true, writable: true });

const { createRoot } = await import('react-dom/client');
const { default: LoadingProvider } = await import('@/providers/Loading');
const { default: SoundPlayerProvider } = await import('@/providers/SoundPlayer');
const { default: WebRTCProvider, useWebRTC } = await import('@/providers/WebRTC');
const { setWebRTC, store } = await import('@/store');
const initialState = store.getState().webrtc;

// Calls the App's listeners as an event of the main process or the socket would.
export function emitToApp(event, ...args) {
  listeners.get(event)?.forEach((callback) => callback(...args));
}

export async function mount(t, element) {
  const root = createRoot({ nodeType: 1, tagName: 'DIV', ownerDocument: document, addEventListener: noop, removeEventListener: noop });
  await act(async () => root.render(element));
  const unmount = () => act(async () => root.unmount());
  t.after(unmount);
  return unmount;
}

// Opens the App with what an earlier run left in localStorage.
export async function openApp(t, localStorageBefore, { isMicrophoneAmplificationEnabled = false } = {}) {
  stored = { ...localStorageBefore };
  settings.getIsMicrophoneAmplificationEnabled = isMicrophoneAmplificationEnabled;
  store.dispatch(setWebRTC(initialState));
  let webRTC;

  const Screen = () => {
    const { startSpeaking, stopSpeaking } = globalThis.transportActions;
    webRTC = { ...useWebRTC(), startSpeaking, stopSpeaking };
    return null;
  };

  await mount(
    t,
    [SoundPlayerProvider, LoadingProvider, WebRTCProvider, Screen].reduceRight((children, component) => createElement(component, null, children), null),
  );

  return {
    webRTC,
    stored: () => ({ ...stored }),
    volumes: () => {
      const { isMicMuted, isSpeakerMuted, micVolume, speakerVolume } = store.getState().webrtc;
      return { isMicMuted, isSpeakerMuted, micVolume, speakerVolume };
    },
    // Takes the mic and returns its gain node's parameter.
    takeMic: async () => {
      await act(async () => webRTC.startSpeaking());
      return gains.at(-1);
    },
    changeMicrophoneAmplification: (isEnabled) => act(async () => emitToApp('is-microphone-amplification-enabled', isEnabled)),
  };
}
