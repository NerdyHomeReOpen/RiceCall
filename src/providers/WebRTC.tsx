import React, { useCallback, useContext, createContext, useMemo, useEffect } from 'react';

import * as ipc from '@/main/ipc';

import * as Store from '@/store';

import Logger from '@/utils/logger';

import { logFailure } from '@/hooks/web-rtc/log-failure';
import { useSharedRefs } from '@/hooks/web-rtc/useSharedRefs';
import { useAudioContext } from '@/hooks/web-rtc/useAudioContext';
import { useMicAudio } from '@/hooks/web-rtc/useMicAudio';
import { useSpeakerAudio } from '@/hooks/web-rtc/useSpeakerAudio';
import { useMixAudio } from '@/hooks/web-rtc/useMixAudio';
import { useRecording } from '@/hooks/web-rtc/useRecording';
import { useSFUTransport } from '@/hooks/web-rtc/useSFUTransport';

import { useSoundPlayer } from './SoundPlayer';
import { useLoading } from './Loading';

interface WebRTCContextType {
  startSpeaking: () => void;
  stopSpeaking: () => void;
  startMixing: () => void;
  stopMixing: () => void;
  startRecording: () => void;
  stopRecording: () => void;
  muteUser: (userId: string) => void;
  unmuteUser: (userId: string) => void;
  pressSpeakKey: () => void;
  releaseSpeakKey: () => void;
  takeMic: (channelId: string) => Promise<void>;
  releaseMic: () => void;
  toggleMixMode: () => void;
  toggleRecording: () => void;
  toggleSpeakerMuted: () => void;
  toggleMicMuted: () => void;
  changeBitrate: (bitrate: number) => void;
  changeMicVolume: (volume: number) => void;
  changeMixVolume: (volume: number) => void;
  changeSpeakerVolume: (volume: number) => void;
  addSpeakerVolume: (value?: number) => void;
  subtractSpeakerVolume: (value?: number) => void;
  changeVoiceThreshold: (voiceThreshold: number) => void;
}

const WebRTCContext = createContext<WebRTCContextType | null>(null);

export const useWebRTC = (): WebRTCContextType => {
  const context = useContext(WebRTCContext);
  if (!context) throw new Error('useWebRTC must be used within a WebRTCProvider');
  return context;
};

interface WebRTCProviderProps {
  children: React.ReactNode;
}

const WebRTCProvider = ({ children }: WebRTCProviderProps): React.JSX.Element => {
  const { playSound } = useSoundPlayer();
  const { loadServer } = useLoading();
  const refs = useSharedRefs();
  const { initAudioContext } = useAudioContext(refs);
  const { startSpeaking, stopSpeaking, pressSpeakKey, releaseSpeakKey, changeMicVolume, toggleMicMuted } = useMicAudio(refs, { initAudioContext, playSound });
  const { initSpeakerAudio, removeSpeakerAudio, changeSpeakerVolume, addSpeakerVolume, subtractSpeakerVolume, toggleSpeakerMuted } = useSpeakerAudio(refs, { initAudioContext });
  const { startMixing, stopMixing, toggleMixMode, changeMixVolume } = useMixAudio(refs, { initAudioContext });
  const { startRecording, stopRecording, toggleRecording } = useRecording(refs, { initAudioContext });
  const { takeMic, releaseMic, muteUser, unmuteUser, changeBitrate } = useSFUTransport(refs, { initAudioContext, initSpeakerAudio, removeSpeakerAudio, startSpeaking, stopSpeaking });

  const initLocalStorage = useCallback(() => {
    const localMicVolume = window.localStorage.getItem('mic-volume') ?? '100';
    const localSpeakerVolume = window.localStorage.getItem('speaker-volume') ?? '100';
    const localIsMicMuted = window.localStorage.getItem('is-mic-muted') ?? 'false';
    const localIsSpeakerMuted = window.localStorage.getItem('is-speaker-muted') ?? 'false';
    const localMutedById = window.localStorage.getItem('muted-by-id') ?? '{}';
    const localVoiceThreshold = window.localStorage.getItem('voice-threshold') ?? '1';

    Store.store.dispatch(
      Store.setWebRTC({
        micVolume: parseInt(localMicVolume),
        speakerVolume: parseInt(localSpeakerVolume),
        isMicMuted: localIsMicMuted === 'true',
        isSpeakerMuted: localIsSpeakerMuted === 'true',
        mutedById: JSON.parse(localMutedById),
        voiceThreshold: parseInt(localVoiceThreshold),
      }),
    );
  }, []);

  const changeVoiceThreshold = useCallback((voiceThreshold: number) => {
    Store.store.dispatch(Store.setWebRTC({ voiceThreshold }));
    window.localStorage.setItem('voice-threshold', voiceThreshold.toString());
  }, []);

  useEffect(() => {
    initLocalStorage();
    initAudioContext().catch(logFailure('Initialize audio context'));
  }, [initLocalStorage, initAudioContext]);

  useEffect(() => {
    const unsubscribe = ipc.sfuDiagnosis.onRequest(async () => {
      let info: { transportId?: string; ip?: string; port?: string } | null = null;

      try {
        if (!refs.receiveTransportRef.current) {
          new Logger('WEB_RTC').info('Not in a channel, attempting to join one for diagnosis using standard logic...');
          let targetServer = null;
          const searchResult = await ipc.api.searchServer({ query: '10' });
          if (!searchResult.ok) throw new Error(searchResult.error.message);
          targetServer = searchResult.data.find((s) => s.displayId === '10' || s.serverId === '10');

          if (!targetServer) {
            const userId = window.localStorage.getItem('user-id');

            if (userId) {
              const serversResult = await ipc.api.fetchServers({ userId });
              if (!serversResult.ok) throw new Error(serversResult.error.message);

              if (serversResult.data.length > 0) {
                targetServer = serversResult.data[0];
              }
            }
          }

          if (targetServer) {
            new Logger('WEB_RTC').info(`Joining Server(${targetServer.serverId}) (${targetServer.displayId}) for diagnosis`);
            loadServer(targetServer.specialId || targetServer.displayId);
            ipc.socket.send('connectServer', { serverId: targetServer.serverId });

            await new Promise<void>((resolve, reject) => {
              let unsubscribeJoinSfuChannel: () => void = () => {};

              const timeout = setTimeout(() => {
                if (unsubscribeJoinSfuChannel) unsubscribeJoinSfuChannel();
                reject(new Error('Timeout waiting for joinSfuChannel after standard join'));
              }, 10000);

              unsubscribeJoinSfuChannel = ipc.socket.on('joinSfuChannel', () => {
                clearTimeout(timeout);
                if (unsubscribeJoinSfuChannel) unsubscribeJoinSfuChannel();
                resolve();
              });
            }).catch((e: unknown) => new Logger('WEB_RTC').error(e instanceof Error ? e.message : String(e)));

            for (let i = 0; i < 5; i++) {
              if (refs.receiveTransportRef.current) break;
              await new Promise((r) => setTimeout(r, 1000));
            }
          }
        } else {
          new Logger('WEB_RTC').info('Already in an SFU session, reusing existing transport for diagnosis');
        }

        if (refs.receiveTransportRef.current) {
          for (let retry = 0; retry < 10; retry++) {
            const stats = await refs.receiveTransportRef.current.getStats();

            stats.forEach((report) => {
              if (report.type === 'candidate-pair' && report.state === 'succeeded') {
                info = {
                  transportId: refs.receiveTransportRef.current?.id,
                  ip: report.remoteCandidateId ? stats.get(report.remoteCandidateId)?.ip : 'unknown',
                  port: report.remoteCandidateId ? stats.get(report.remoteCandidateId)?.port : 'unknown',
                };

                if (!info.ip || info.ip === 'unknown') {
                  const remoteCandidate = stats.get(report.remoteCandidateId);

                  if (remoteCandidate) {
                    info.ip = remoteCandidate.ip || remoteCandidate.address;
                    info.port = remoteCandidate.port;
                  }
                }
              }
            });

            await new Promise((r) => setTimeout(r, 1000));
          }
        }
      } catch (e) {
        new Logger('WEB_RTC').error(`Error getting stats or joining channel: ${e instanceof Error ? e.message : String(e)}`);
      }

      ipc.sfuDiagnosis.response(info);
    });

    return () => unsubscribe();
  }, [loadServer, refs.receiveTransportRef]);

  const contextValue = useMemo(
    () => ({
      startSpeaking,
      stopSpeaking,
      startMixing,
      stopMixing,
      startRecording,
      stopRecording,
      muteUser,
      unmuteUser,
      pressSpeakKey,
      releaseSpeakKey,
      takeMic,
      releaseMic,
      toggleMixMode,
      toggleRecording,
      toggleSpeakerMuted,
      toggleMicMuted,
      changeBitrate,
      changeMicVolume,
      changeMixVolume,
      changeSpeakerVolume,
      addSpeakerVolume,
      subtractSpeakerVolume,
      changeVoiceThreshold,
    }),
    [
      startSpeaking,
      stopSpeaking,
      startMixing,
      stopMixing,
      startRecording,
      stopRecording,
      muteUser,
      unmuteUser,
      pressSpeakKey,
      releaseSpeakKey,
      takeMic,
      releaseMic,
      toggleMixMode,
      toggleRecording,
      toggleSpeakerMuted,
      toggleMicMuted,
      changeBitrate,
      changeMicVolume,
      changeMixVolume,
      changeSpeakerVolume,
      addSpeakerVolume,
      subtractSpeakerVolume,
      changeVoiceThreshold,
    ],
  );

  return <WebRTCContext.Provider value={contextValue}>{children}</WebRTCContext.Provider>;
};

WebRTCProvider.displayName = 'WebRTCProvider';

export default WebRTCProvider;
