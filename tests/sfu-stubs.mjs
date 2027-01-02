// Runs the App's own useSFUTransport and useSpeakerAudio against a small Main Service: both ends keep their transports, producers and consumers, as mediasoup does.
import { act, createElement, useCallback } from 'react';

import { emitToApp, mount } from './web-rtc-stubs.mjs';

globalThis.MediaStream = class {
  constructor(tracks) {
    this.tracks = tracks;
  }

  getTracks = () => this.tracks;
  getAudioTracks = () => this.tracks;
};

const { useSFUTransport } = await import('@/hooks/web-rtc/useSFUTransport');
const { useSpeakerAudio } = await import('@/hooks/web-rtc/useSpeakerAudio');
const { setIsSocketConnected, setUser, setWebRTC, store, updateUser } = await import('@/store');
const { getDefaultUser } = await import('@/utils/default');
export const ME = 'me';
export const CHANNEL = 'channel-1';
const NOT_FOUND = { ok: false, error: { status: 404, message: 'message:data-not-found' } };
const NO_CONNECTION = { ok: false, error: { status: 0, message: 'message:network-error' } };
const NO_CHANNEL_GIVEN = { ok: false, error: { status: 400, message: 'message:invalid-request' } };
const NOT_IN_CHANNEL = { ok: false, error: { status: 403, message: 'message:permission-denied' } };

const settle = async () => {
  for (let i = 0; i < 20; i++) await new Promise((resolve) => setImmediate(resolve));
};

// The transport of the App's side. Closing it closes the one of Main Service, as the DTLS alert does.
class TransportStub {
  closed = false;
  connectionState = 'new';
  listeners = {};
  children = [];

  constructor(id, service) {
    this.id = id;
    this.service = service;
  }

  on(event, listener) {
    (this.listeners[event] ??= []).push(listener);
  }

  getStats = async () => new Map();

  async changeState(state) {
    if (this.closed || this.connectionState === state) return;
    this.connectionState = state;
    await Promise.all((this.listeners.connectionstatechange ?? []).map((listener) => listener(state)));
  }

  // The packets of the voice go another way than the requests, so one can be blocked without the other.
  async connect() {
    if (this.connectionState === 'new') await this.changeState('connecting');
    if (!this.service.isMediaBlocked) await this.changeState('connected');
  }

  close() {
    if (this.closed) return;
    this.closed = true;
    this.children.forEach((child) => child.closeWithTransport());
    this.service.closeTransport(this.id);
  }

  addChild(fields) {
    const listeners = {};

    const child = {
      ...fields,
      closed: false,
      on: (event, listener) => (listeners[event] = listener),
      close: () => void (child.closed = true),
      closeWithTransport: () => {
        child.closed = true;
        listeners.transportclose?.();
      },
    };

    this.children.push(child);
    return child;
  }

  async produce() {
    await this.connect();
    const { id } = await new Promise((resolve, reject) => this.listeners.produce[0]({ kind: 'audio', rtpParameters: {} }, resolve, reject));
    if (this.closed) throw new Error('transport closed');
    return this.addChild({ id });
  }

  async consume({ id, producerId, appData }) {
    if (this.closed) throw new Error('transport closed');
    const consumer = this.addChild({ id, producerId, appData, isPaused: false });
    consumer.track = { consumer, enabled: true, stop: () => {} };

    // As in mediasoup, each does nothing when the consumer is in that state already, whatever has become of the track.
    const setPaused = (isPaused) => {
      if (consumer.closed || consumer.isPaused === isPaused) return;
      consumer.isPaused = isPaused;
      consumer.track.enabled = !isPaused;
    };

    consumer.pause = () => setPaused(true);
    consumer.resume = () => setPaused(false);
    if (this.connectionState === 'new') await this.connect();
    return consumer;
  }
}

class MainServiceStub {
  isOnline = true;
  isMediaBlocked = false;
  channelId = null;
  transports = new Map();
  producers = new Map();
  requests = [];

  // Holds back the answers to these events until release is called.
  held = null;

  // The connection is lost while the App asks for this.
  failing = null;

  nextId = 1;

  createId(name) {
    return `${name}-${this.nextId++}`;
  }

  emit(event, ...args) {
    if (this.isOnline) emitToApp(event, ...args);
  }

  // The order of Main Service: the change is made first, then the App gets the answer.
  answer = async (event, payload) => {
    this.requests.push({ event, ...payload });
    const result = !this.isOnline || event === this.failing ? NO_CONNECTION : this.handle(event, payload);
    if (this.held?.event === event) await this.held.promise;
    return result;
  };

  hold(event) {
    let release;
    const promise = new Promise((resolve) => (release = resolve));
    this.held = { event, promise };

    return async () => {
      this.held = null;
      await act(async () => release());
      await act(settle);
    };
  }

  handle(event, payload) {
    if (event === 'connectSfuTransport') return { ok: true, data: null };
    if (!payload.channelId) return NO_CHANNEL_GIVEN;
    if (payload.channelId !== this.channelId) return NOT_IN_CHANNEL;

    if (event === 'createSfuTransport') {
      for (const [id, { direction }] of this.transports) if (direction === payload.direction) this.closeTransport(id);
      const id = this.createId(payload.direction);
      this.transports.set(id, { direction: payload.direction });
      const producers = [...this.producers].filter(([, { userId }]) => userId !== ME).map(([producerId, { userId }]) => ({ id: producerId, kind: 'audio', userId }));
      const iceCandidates = [{ address: '203.0.113.7', port: 40000 }];
      return { ok: true, data: payload.direction === 'recv' ? { id, iceCandidates, producers } : { id, iceCandidates } };
    }

    if (!this.transports.has(payload.transportId)) return NOT_FOUND;
    if (event === 'createSfuProducer') return { ok: true, data: { id: this.addProducer(ME, payload.transportId), userId: ME, kind: 'audio' } };
    const producer = this.producers.get(payload.producerId);
    if (!producer) return NOT_FOUND;
    return { ok: true, data: { id: this.createId('consumer'), producerId: payload.producerId, userId: producer.userId, kind: 'audio', rtpParameters: {} } };
  }

  addProducer(userId, transportId = null) {
    const id = this.createId(`producer-${userId}`);
    this.producers.set(id, { userId, transportId });
    if (userId !== ME) this.emit('sfuProducerAdd', { producerId: id, userId, channelId: this.channelId });
    return id;
  }

  removeProducer(id) {
    const { userId } = this.producers.get(id);
    this.producers.delete(id);
    this.emit('sfuProducerRemove', { producerId: id, userId });
  }

  closeTransport(id) {
    this.transports.delete(id);
    for (const [producerId, { transportId }] of this.producers) if (transportId === id) this.removeProducer(producerId);
  }

  getProducerIds(userId) {
    return [...this.producers].filter(([, producer]) => producer.userId === userId).map(([id]) => id);
  }

  getSpeakers() {
    return [...this.producers].map(([producerId, { userId }]) => ({ producerId, userId }));
  }

  countRequests(event, direction) {
    return this.requests.filter((request) => request.event === event && (!direction || request.direction === direction)).length;
  }
}

// `mutedById` has whom an earlier run muted.
export async function openVoice(t, { mutedById = {} } = {}) {
  const service = new MainServiceStub();
  const transports = [];
  const audio = new Map();
  let microphoneStarts = 0;

  // The sound of the browser is ready at once, unless a test puts another promise here.
  const audioContext = { promise: Promise.resolve() };

  const ref = (current) => ({ current });

  const createTransport = ({ id }) => {
    const transport = new TransportStub(id, service);
    transports.push(transport);
    return transport;
  };

  const refs = {
    audioProducerRef: ref(null),
    inputDestinationRef: ref(null),
    bitrateRef: ref(64000),
    deviceRef: ref({ loaded: true, rtpCapabilities: {}, createSendTransport: createTransport, createRecvTransport: createTransport }),
    sendTransportRef: ref(null),
    receiveTransportRef: ref(null),
    consumersRef: ref({}),
    sfuAddressRef: ref(null),
    audioContextRef: ref(new AudioContext()),
    outputDestinationRef: ref({}),
    masterGainNodeRef: ref({ gain: { value: 1 } }),
    speakerNodesRef: ref({}),
    speakingChecksRef: ref({}),
    speakerRef: ref(null),
    outputAudioDeviceRef: ref(''),
  };

  const dependencies = {
    initAudioContext: async () => {
      await audioContext.promise;
      refs.inputDestinationRef.current = { stream: { getAudioTracks: () => [{}] } };
    },
    startSpeaking: () => {
      microphoneStarts++;
      store.dispatch(setWebRTC({ isMicTaken: true }));
    },
    stopSpeaking: () => store.dispatch(setWebRTC({ isMicTaken: false })),
    releaseSpeakKey: () => {},
  };

  let hook;

  const Voice = () => {
    const { initSpeakerAudio, removeSpeakerAudio } = useSpeakerAudio(refs, { ...dependencies, outputAudioDevice: '' });

    hook = useSFUTransport(refs, {
      ...dependencies,
      initSpeakerAudio: useCallback(
        (userId, stream) => {
          audio.set(userId, stream.tracks[0].consumer);
          initSpeakerAudio(userId, stream);
        },
        [initSpeakerAudio],
      ),
      removeSpeakerAudio: useCallback(
        (userId) => {
          audio.delete(userId);
          removeSpeakerAudio(userId);
        },
        [removeSpeakerAudio],
      ),
    });

    return null;
  };

  window.ipcRenderer.socketEmit = service.answer;
  store.dispatch(setWebRTC({ isMicTaken: false, mutedById }));
  store.dispatch(setIsSocketConnected(true));
  store.dispatch(updateUser({ userId: ME }));
  t.after(() => store.dispatch(setUser(getDefaultUser())));
  const unmount = await mount(t, createElement(Voice));

  const setIsOnline = (isOnline) => {
    service.isOnline = isOnline;
    store.dispatch(setIsSocketConnected(isOnline));
  };

  const run = async (action) => {
    await act(async () => action());
    await act(settle);
  };

  const join = (producers) => service.emit('joinSfuChannel', { channelId: service.channelId, ...(producers && { producers }) });

  return {
    service,
    transports,
    run,
    enter: (channelId = CHANNEL) =>
      run(() => {
        if (service.channelId) service.emit('leaveSfuChannel');
        service.transports.forEach((_, id) => service.closeTransport(id));
        service.producers.clear();
        service.channelId = channelId;
        join([]);
      }),
    leave: () =>
      run(() => {
        service.channelId = null;
        service.transports.forEach((_, id) => service.closeTransport(id));
        service.emit('userUpdate', { update: { currentServerId: null, currentChannelId: null } });
        service.emit('leaveSfuChannel');
      }),
    // The mic button hands over the channel that is loaded, which is none for a moment after a start.
    takeMic: (channelId = service.channelId) => run(() => void hook.takeMic(channelId)),
    releaseMic: () => run(() => hook.releaseMic()),
    speak: async (userId) => {
      let producerId;
      await run(() => void (producerId = service.addProducer(userId)));
      return producerId;
    },
    stopSpeaking: (userId) => run(() => service.getProducerIds(userId).forEach((id) => service.removeProducer(id))),
    loseConnection: () => run(() => setIsOnline(false)),
    // hasProducers is false for Main Service up to 0.5.2.
    reconnect: ({ hasProducers = true } = {}) =>
      run(() => {
        setIsOnline(true);
        join(hasProducers ? service.getSpeakers() : undefined);
      }),
    // Everything about voice is only in the memory of Main Service, and the App does not notice at once that the other end of its transports is gone.
    restartService: () =>
      run(() => {
        setIsOnline(false);
        service.transports.clear();
        service.producers.clear();
      }),
    // Somebody with the right to do so moved the user during the break: the leaveSfuChannel of that moment never arrives.
    reconnectInChannel: (channelId) =>
      run(() => {
        service.transports.clear();
        service.producers.clear();
        service.channelId = channelId;
        setIsOnline(true);
        join([]);
      }),
    // Main Service has taken the user out of the channel during the break, and says so with the first userUpdate.
    reconnectOutsideChannel: () =>
      run(() => {
        service.channelId = null;
        service.transports.clear();
        service.producers.clear();
        setIsOnline(true);
        service.emit('userUpdate', { update: { status: 'online', currentServerId: null, currentChannelId: null } });
      }),
    breakTransport: (direction, state = 'disconnected') => run(() => (direction === 'send' ? refs.sendTransportRef : refs.receiveTransportRef).current.changeState(state)),
    // The packets of the voice stop, and the browser notices.
    blockMedia: () =>
      run(async () => {
        service.isMediaBlocked = true;
        for (const transport of transports.filter(({ connectionState }) => connectionState === 'connected')) await transport.changeState('disconnected');
      }),
    // Without `isNoticed` the transports of the App stay as they are, and only new ones connect.
    restoreMedia: ({ isNoticed = false } = {}) =>
      run(async () => {
        service.isMediaBlocked = false;
        if (isNoticed) for (const transport of transports.filter(({ connectionState }) => !['new', 'connected'].includes(connectionState))) await transport.changeState('connected');
      }),
    close: () => run(unmount),
    muteUser: (userId) => run(() => hook.muteUser(userId)),
    unmuteUser: (userId) => run(() => hook.unmuteUser(userId)),
    // Whose voice really arrives: the audio plays and is not muted, and both ends of its transport and its producer are there.
    hears: () =>
      [...audio]
        .filter(([, consumer]) => {
          const transport = transports.find(({ children }) => children.includes(consumer));

          return (
            !consumer.closed &&
            consumer.track.enabled &&
            !transport.closed &&
            transport.connectionState === 'connected' &&
            service.transports.has(transport.id) &&
            service.producers.has(consumer.producerId)
          );
        })
        .map(([userId]) => userId)
        .sort(),
    // Consumers that are still open on the App's side.
    openConsumers: () =>
      transports
        .flatMap(({ children }) => children)
        .filter((child) => 'producerId' in child && !child.closed)
        .map(({ producerId }) => producerId),
    // The own voice reaches Main Service.
    isSendConnected: () => refs.sendTransportRef.current?.connectionState === 'connected' && service.getProducerIds(ME).length === 1,
    sfuAddress: () => refs.sfuAddressRef.current,
    openTransports: () => transports.filter(({ closed }) => !closed).map(({ id }) => id),
    isMicTaken: () => store.getState().webrtc.isMicTaken,
    countMicrophoneStarts: () => microphoneStarts,
    holdAudioContext: () => {
      let release;
      audioContext.promise = new Promise((resolve) => (release = resolve));
      return () => run(() => release());
    },
  };
}
