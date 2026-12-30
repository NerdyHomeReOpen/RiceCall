import { useCallback, useEffect, useRef, useState } from 'react';
import type * as mediasoupClient from 'mediasoup-client';

import * as ipc from '@/main/ipc';

import * as Store from '@/store';

import Logger from '@/utils/logger';

import { logFailure } from './log-failure';
import { TransportKeeper, getRetryDelay, isFailureLogged } from './transport-keeper';
import type { Attempt } from './transport-keeper';
import type { SharedRefs } from './useSharedRefs';

type CandidatePairInfo = Pick<RTCIceCandidatePairStats, 'state' | 'currentRoundTripTime' | 'requestsSent' | 'responsesReceived' | 'localCandidateId' | 'remoteCandidateId'>;

interface UseSFUTransportDependencies {
  initAudioContext: () => Promise<void>;
  initSpeakerAudio: (userId: string, stream: MediaStream) => void;
  removeSpeakerAudio: (userId: string) => void;
  startSpeaking: () => void;
  stopSpeaking: () => void;
  releaseSpeakKey: () => void;
}

export type UseSFUTransportResult = {
  takeMic: (channelId: string) => Promise<void>;
  releaseMic: () => void;
  muteUser: (userId: string) => void;
  unmuteUser: (userId: string) => void;
  changeBitrate: (bitrate: number) => void;
};

// The only place that turns the track of a consumer on or off: mediasoup ignores a resume when it did not pause the consumer itself.
function applyMuted(consumer: mediasoupClient.types.Consumer): void {
  const { mutedById } = Store.store.getState().webrtc;

  if (mutedById[String(consumer.appData.userId)]) consumer.pause();
  else consumer.resume();
}

function isConnected(transport: mediasoupClient.types.Transport | null): boolean {
  return !!transport && !transport.closed && transport.connectionState === 'connected';
}

function connectThroughSocket(transport: mediasoupClient.types.Transport, keeper: TransportKeeper): void {
  transport.on('connect', ({ dtlsParameters }, callback, errorCallback) => {
    ipc.socket
      .emit('connectSfuTransport', { transportId: transport.id, dtlsParameters })
      .then((result) => {
        if (!result.ok) return errorCallback(new Error(result.error.message));
        keeper.log(`${transport.direction} transport connected to SFU`);
        callback();
      })
      .catch(errorCallback);
  });
}

async function reportSendState(transport: mediasoupClient.types.Transport, state: string, channelId: string): Promise<void> {
  let info: CandidatePairInfo | null = null;
  const stats = await transport.getStats().catch(() => null);

  stats?.forEach((report) => {
    if (report.type === 'candidate-pair') {
      info = {
        state: report.state,
        currentRoundTripTime: report.currentRoundTripTime,
        requestsSent: report.requestsSent,
        responsesReceived: report.responsesReceived,
        localCandidateId: report.localCandidateId,
        remoteCandidateId: report.remoteCandidateId,
      };
    }
  });

  ipc.webrtc.signalStateChange({ signalState: state, userId: localStorage.getItem('user-id') || 'unknown-user', channelId });
  new Logger('WEB_RTC').error(`SendTransport connection stats: ${JSON.stringify(info)}`);
}

export const useSFUTransport = (
  refs: SharedRefs,
  { initAudioContext, initSpeakerAudio, removeSpeakerAudio, startSpeaking, stopSpeaking, releaseSpeakKey }: UseSFUTransportDependencies,
): UseSFUTransportResult => {
  const { audioProducerRef, inputDestinationRef, bitrateRef, deviceRef, sendTransportRef, receiveTransportRef, sfuAddressRef, consumersRef } = refs;
  const currentChannelIdRef = useRef<string | null>(null);

  // Counts every joining and leaving, so that the work for an earlier one notices that it is over.
  const joinIdRef = useRef<number>(0);

  const [sendKeeper] = useState(() => new TransportKeeper('send'));
  const [receiveKeeper] = useState(() => new TransportKeeper('recv'));

  // The mic queue gives the user the mic; webrtc.isMicTaken follows once the connection for it is there.
  const isMicWantedRef = useRef<boolean>(false);

  // The consumers being created, by producer, with their transport. One that is taken out of here is no longer wanted.
  const pendingConsumersRef = useRef<Map<string, mediasoupClient.types.Transport>>(new Map());

  // Who began to speak after Main Service listed the speakers for a transport that is not there yet.
  const announcedProducersRef = useRef<Set<string>>(new Set());

  // The speakers whose sound could not be had, with the time of the next try.
  const consumerTimersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());

  // Asks for the transport and gives what Main Service answered, or null when it is no longer wanted.
  const requestTransport = useCallback(
    async (direction: 'send' | 'recv', channelId: string, isCurrent: Attempt['isCurrent']) => {
      const result = await ipc.socket.emit('createSfuTransport', { direction, channelId });
      if (!result.ok) throw new Error(result.error.message);
      if (!deviceRef.current.loaded) await deviceRef.current.load({ routerRtpCapabilities: result.data.routerRtpCapabilities });
      return isCurrent() ? result.data : null;
    },
    [deviceRef],
  );

  // Resolves to true when Main Service no longer has the transport, so that it has to be set up again. Throws when this one voice cannot be had.
  const consumeOne = useCallback(
    async (producerId: string, channelId: string) => {
      const transport = receiveTransportRef.current;
      if (!transport) return false;
      const pendingConsumers = pendingConsumersRef.current;
      const isWanted = () => pendingConsumers.get(producerId) === transport;
      if (consumersRef.current[producerId] || isWanted()) return false;
      pendingConsumers.set(producerId, transport);

      try {
        const result = await ipc.socket.emit('createSfuConsumer', {
          transportId: transport.id,
          producerId,
          rtpCapabilities: deviceRef.current.rtpCapabilities,
          channelId,
        });

        if (!result.ok) {
          // A producer that has just closed gets a 404 too, but its sfuProducerRemove arrives first.
          if (result.error.status === 404) return isWanted();

          throw new Error(result.error.message);
        }

        if (!isWanted()) return false;
        const consumerInfo = result.data;

        const consumer = await transport.consume({
          id: consumerInfo.id,
          kind: consumerInfo.kind,
          producerId: consumerInfo.producerId,
          appData: { userId: consumerInfo.userId },
          rtpParameters: consumerInfo.rtpParameters,
        });

        if (!isWanted()) {
          consumer.close();
          return false;
        }

        consumersRef.current[producerId] = consumer;
        const userId = consumer.appData.userId;
        if (!userId || typeof userId !== 'string') return false;
        applyMuted(consumer);
        const stream = new MediaStream([consumer.track]);
        initSpeakerAudio(userId, stream);
        receiveKeeper.log(`Consumed producer for User(${userId})`);
        return false;
      } catch (e) {
        if (isWanted()) throw e;
        return false;
      } finally {
        if (isWanted()) pendingConsumers.delete(producerId);
      }
    },
    [initSpeakerAudio, receiveTransportRef, deviceRef, consumersRef, receiveKeeper],
  );

  const stopConsumerTimer = useCallback((producerId: string) => {
    clearTimeout(consumerTimersRef.current.get(producerId));
    consumerTimersRef.current.delete(producerId);
  }, []);

  // Only this one voice is tried again: setting up the transport anew would interrupt all others.
  const consumeWithRetries = useCallback(
    async (producerId: string, channelId: string, failureCount = 0): Promise<boolean> => {
      stopConsumerTimer(producerId);

      try {
        return await consumeOne(producerId, channelId);
      } catch (e) {
        const delay = getRetryDelay(failureCount);
        if (isFailureLogged(failureCount)) logFailure(`Consume producer(${producerId}), next try in ${delay}ms,`)(e);

        consumerTimersRef.current.set(
          producerId,
          setTimeout(() => void consumeWithRetries(producerId, channelId, failureCount + 1), delay),
        );

        return false;
      }
    },
    [consumeOne, stopConsumerTimer],
  );

  const closeConsumer = useCallback(
    (producerId: string) => {
      const consumer = consumersRef.current[producerId];
      delete consumersRef.current[producerId];
      consumer.close();
      if (typeof consumer.appData.userId === 'string') removeSpeakerAudio(consumer.appData.userId);
    },
    [removeSpeakerAudio, consumersRef],
  );

  const unconsumeOne = useCallback(
    (producerId: string) => {
      stopConsumerTimer(producerId);
      announcedProducersRef.current.delete(producerId);
      pendingConsumersRef.current.delete(producerId);
      if (!consumersRef.current[producerId]) return;
      receiveKeeper.log(`Unconsumed producer for User(${consumersRef.current[producerId].appData.userId})`);
      closeConsumer(producerId);
    },
    [closeConsumer, stopConsumerTimer, consumersRef, receiveKeeper],
  );

  const closeSendTransport = useCallback(() => {
    sendTransportRef.current?.close();
    sendTransportRef.current = null;
    audioProducerRef.current = null;
  }, [sendTransportRef, audioProducerRef]);

  const closeReceiveTransport = useCallback(() => {
    [...consumerTimersRef.current.keys()].forEach(stopConsumerTimer);
    announcedProducersRef.current.clear();
    pendingConsumersRef.current.clear();
    receiveTransportRef.current?.close();
    receiveTransportRef.current = null;
    sfuAddressRef.current = null;
    Object.keys(consumersRef.current).forEach(closeConsumer);
  }, [closeConsumer, stopConsumerTimer, receiveTransportRef, sfuAddressRef, consumersRef]);

  const openSend = useCallback(
    async (channelId: string, { isCurrent, watch }: Attempt) => {
      const track = inputDestinationRef.current?.stream.getAudioTracks()[0];
      if (!track) throw new Error('no input track available');
      closeSendTransport();
      const options = await requestTransport('send', channelId, isCurrent);
      if (!options) return;
      const transport = deviceRef.current.createSendTransport(options);
      sendTransportRef.current = transport;
      watch(transport);
      connectThroughSocket(transport, sendKeeper);

      transport.on('connectionstatechange', (state) => {
        const isBroken = state === 'failed' || state === 'disconnected' || state === 'closed';
        if (isBroken && isCurrent() && !sendKeeper.isQuiet()) reportSendState(transport, state, channelId).catch(logFailure('Report send transport'));
      });

      transport.on('produce', ({ kind, rtpParameters }, callback, errorCallback) => {
        ipc.socket
          .emit('createSfuProducer', { transportId: transport.id, kind, rtpParameters, channelId })
          .then((result) => {
            if (!result.ok) return errorCallback(new Error(result.error.message));
            sendKeeper.log('send transport produced to SFU');
            callback({ id: result.data.id });
          })
          .catch(errorCallback);
      });

      const producer = await transport.produce({
        track,
        encodings: [{ maxBitrate: bitrateRef.current }],
        codecOptions: {
          opusStereo: true,
          opusDtx: false,
          opusFec: true,
          opusMaxPlaybackRate: 48000,
          opusMaxAverageBitrate: bitrateRef.current,
        },
        stopTracks: false,
      });

      producer.on('transportclose', () => {
        sendKeeper.log('Producer transport closed');
        if (audioProducerRef.current === producer) audioProducerRef.current = null;
      });

      producer.on('trackended', () => {
        new Logger('WEB_RTC').info('Producer track ended');
        if (audioProducerRef.current === producer) audioProducerRef.current = null;
        producer.close();
      });

      audioProducerRef.current = producer;
    },
    [audioProducerRef, inputDestinationRef, bitrateRef, deviceRef, sendTransportRef, sendKeeper, closeSendTransport, requestTransport],
  );

  // The mic queue does not ask again, so this goes on until the connection is there or the mic is left.
  const startSend = useCallback(
    async (channelId: string) => {
      await sendKeeper.start(async (attempt) => {
        if (!inputDestinationRef.current) await initAudioContext();
        if (!attempt.isCurrent()) return;

        try {
          await openSend(channelId, attempt);
        } catch (e) {
          // A connection without a voice must not pass for a good one at the next joinSfuChannel.
          if (attempt.isCurrent()) sendTransportRef.current?.close();

          throw e;
        }

        if (attempt.isCurrent() && !Store.store.getState().webrtc.isMicTaken) startSpeaking();
      });
    },
    [inputDestinationRef, sendTransportRef, sendKeeper, initAudioContext, openSend, startSpeaking],
  );

  const openReceive = useCallback(
    async (channelId: string, { isCurrent, watch }: Attempt) => {
      closeReceiveTransport();
      const options = await requestTransport('recv', channelId, isCurrent);
      if (!options) return;
      const transport = deviceRef.current.createRecvTransport(options);
      const [{ address, port }] = options.iceCandidates;
      receiveTransportRef.current = transport;
      sfuAddressRef.current = { ip: address, port };
      watch(transport);
      connectThroughSocket(transport, receiveKeeper);
      const producerIds = new Set([...(options.producers ?? []).map(({ id }) => id), ...announcedProducersRef.current]);
      announcedProducersRef.current.clear();
      for (const producerId of producerIds) void consumeWithRetries(producerId, channelId);
    },
    [consumeWithRetries, closeReceiveTransport, requestTransport, deviceRef, receiveTransportRef, sfuAddressRef, receiveKeeper],
  );

  const startReceive = useCallback(async (channelId: string) => await receiveKeeper.start((attempt) => openReceive(channelId, attempt)), [receiveKeeper, openReceive]);

  // Consumes on the transport in use, which may be gone from Main Service after a restart.
  const listenTo = useCallback(
    async (producerId: string, channelId: string) => {
      const transport = receiveTransportRef.current;

      if (!transport) {
        if (channelId === currentChannelIdRef.current) announcedProducersRef.current.add(producerId);
        return;
      }

      const isTransportLost = await consumeWithRetries(producerId, channelId);

      // Several speakers can find out at the same time; the first one has replaced the transport by then.
      if (isTransportLost && receiveTransportRef.current === transport) await startReceive(channelId);
    },
    [consumeWithRetries, startReceive, receiveTransportRef],
  );

  // The sfuProducerAdd and sfuProducerRemove of a lost connection never arrive, so the consumers are compared with who speaks now.
  const alignConsumers = useCallback(
    (producers: { producerId: string; userId: string }[], channelId: string) => {
      const ownUserId = Store.store.getState().user.data.userId;
      const producerIds = new Set(producers.filter(({ userId }) => userId !== ownUserId).map(({ producerId }) => producerId));

      for (const producerId of [...Object.keys(consumersRef.current), ...pendingConsumersRef.current.keys()]) {
        if (!producerIds.has(producerId)) unconsumeOne(producerId);
      }

      for (const producerId of producerIds) listenTo(producerId, channelId).catch(logFailure('Consume producer'));
    },
    [listenTo, unconsumeOne, consumersRef],
  );

  const closeSend = useCallback(() => {
    sendKeeper.stop();
    closeSendTransport();
  }, [sendKeeper, closeSendTransport]);

  const leaveChannel = useCallback(() => {
    joinIdRef.current++;
    currentChannelIdRef.current = null;
    releaseSpeakKey();
    closeSend();
    receiveKeeper.stop();
    closeReceiveTransport();
  }, [closeSend, receiveKeeper, closeReceiveTransport, releaseSpeakKey]);

  const takeMic = useCallback(
    async (channelId: string) => {
      // After a start the mic queue can be there before the channel; the mic button calls again with its id.
      if (!channelId || Store.store.getState().webrtc.isMicTaken) return;

      isMicWantedRef.current = true;
      currentChannelIdRef.current = channelId;
      await startSend(channelId);
    },
    [startSend],
  );

  const releaseMic = useCallback(() => {
    isMicWantedRef.current = false;
    closeSend();
    stopSpeaking();
  }, [closeSend, stopSpeaking]);

  const setIsUserMuted = useCallback(
    (userId: string, isMuted: boolean) => {
      Store.store.dispatch(Store.setMutedId({ id: userId, isMuted }));
      window.localStorage.setItem('muted-by-id', JSON.stringify(Store.store.getState().webrtc.mutedById));
      Object.values(consumersRef.current).forEach(applyMuted);
    },
    [consumersRef],
  );

  const muteUser = useCallback((userId: string) => setIsUserMuted(userId, true), [setIsUserMuted]);
  const unmuteUser = useCallback((userId: string) => setIsUserMuted(userId, false), [setIsUserMuted]);

  const changeBitrate = useCallback(
    (bitrate: number) => {
      audioProducerRef.current?.setRtpEncodingParameters({ maxBitrate: bitrate });
      bitrateRef.current = bitrate;
    },
    [audioProducerRef, bitrateRef],
  );

  useEffect(() => {
    const unsubscribe = ipc.socket.on('joinSfuChannel', async ({ channelId, producers }) => {
      const isSameChannel = currentChannelIdRef.current === channelId;
      const ownProducerId = audioProducerRef.current?.id;

      // Main Service up to 0.5.2 sends no producers; the state of the connection decides alone then.
      const isOwnProducerKnown = !producers || producers.some(({ producerId }) => producerId === ownProducerId);

      const isSendKept = isSameChannel && isConnected(sendTransportRef.current) && isOwnProducerKnown;
      const isReceiveKept = isSameChannel && isConnected(receiveTransportRef.current) && !!producers;
      const joinId = ++joinIdRef.current;
      currentChannelIdRef.current = channelId;
      if (!isSameChannel) releaseSpeakKey();

      if (isReceiveKept) {
        new Logger('WEB_RTC').info(`Deduped joinSfuChannel on Channel(${channelId}): transport already healthy`);
        alignConsumers(producers, channelId);
      } else {
        await startReceive(channelId);
      }

      if (isMicWantedRef.current && !isSendKept && joinIdRef.current === joinId) await startSend(channelId);
    });

    return () => unsubscribe();
  }, [startReceive, startSend, alignConsumers, releaseSpeakKey, audioProducerRef, receiveTransportRef, sendTransportRef]);

  useEffect(() => {
    const unsubscribe = ipc.socket.on('leaveSfuChannel', leaveChannel);
    return () => unsubscribe();
  }, [leaveChannel]);

  useEffect(() => leaveChannel, [leaveChannel]);

  // After a break of more than a minute the user is out of the channel, and only the userUpdate of the new connection says so.
  useEffect(() => {
    const unsubscribe = ipc.socket.on('userUpdate', (...args) => {
      if (args.some(({ update }) => update.currentChannelId === null)) leaveChannel();
    });

    return () => unsubscribe();
  }, [leaveChannel]);

  useEffect(() => {
    const unsubscribe = ipc.socket.on('sfuProducerAdd', ({ userId, producerId, channelId }: { userId: string; producerId: string; channelId: string }) => {
      new Logger('WEB_RTC').info(`Producer added for User(${userId})`);
      listenTo(producerId, channelId).catch(logFailure('Consume producer'));
    });

    return () => unsubscribe();
  }, [listenTo]);

  useEffect(() => {
    const unsubscribe = ipc.socket.on('sfuProducerRemove', ({ userId, producerId }: { userId: string; producerId: string }) => {
      new Logger('WEB_RTC').info(`Producer closed for User(${userId})`);
      unconsumeOne(producerId);
    });

    return () => unsubscribe();
  }, [unconsumeOne]);

  useEffect(() => {
    const interval = setInterval(async () => {
      const sendTransport = sendTransportRef.current;
      const receiveTransport = receiveTransportRef.current;
      const transport = sendTransport || receiveTransport;

      if (transport) {
        const s = transport.connectionState;

        if (s === 'connected') Store.store.dispatch(Store.setWebRTC({ status: 'connected' }));
        else if (s === 'failed') Store.store.dispatch(Store.setWebRTC({ status: 'failed' }));
        else if (s === 'new' || s === 'connecting') Store.store.dispatch(Store.setWebRTC({ status: 'connecting' }));
        else Store.store.dispatch(Store.setWebRTC({ status: 'disconnected' }));

        const activeTransport = [sendTransport, receiveTransport].find((t) => t?.connectionState === 'connected') ?? null;

        if (activeTransport) {
          const stats = await activeTransport.getStats().catch(() => null);

          stats?.forEach((report) => {
            if (report.type === 'candidate-pair' && report.state === 'succeeded') {
              if (report.currentRoundTripTime) {
                Store.store.dispatch(Store.setWebRTC({ latency: Math.round(report.currentRoundTripTime * 1000) }));
              }
            }
          });
        } else {
          Store.store.dispatch(Store.setWebRTC({ latency: 0 }));
        }
      } else {
        Store.store.dispatch(Store.setWebRTC({ status: 'disconnected', latency: 0 }));
      }
    }, 500);

    return () => clearInterval(interval);
  }, [sendTransportRef, receiveTransportRef]);

  return {
    takeMic,
    releaseMic,
    muteUser,
    unmuteUser,
    changeBitrate,
  };
};
