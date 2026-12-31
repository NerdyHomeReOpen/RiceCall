import { useEffect } from 'react';
import type * as mediasoupClient from 'mediasoup-client';

import Logger from '@/utils/logger';

import type { SharedRefs } from './useSharedRefs';
import { describeVoiceQuality, readVoiceQuality } from './voice-quality';
import type { VoiceQuality } from './voice-quality';

const READ_INTERVAL_MS = 5_000;

// A bad connection stays bad for long, and its log would push out everything else.
const LOG_INTERVAL_MS = 60_000;

const MAX_LOSS_RATE = 0.05;

type Transport = mediasoupClient.types.Transport;

// Writes down how the voice was when it breaks, and when much of it gets lost. Only into the log of the user's own computer.
export function useVoiceQualityLog({ sendTransportRef, receiveTransportRef }: Pick<SharedRefs, 'sendTransportRef' | 'receiveTransportRef'>): void {
  useEffect(() => {
    const watch = (direction: 'send' | 'recv', getTransport: () => Transport | null) => {
      let watched: Transport | null = null;
      let quality: VoiceQuality | null = null;
      const loggedAt = { break: -Infinity, loss: -Infinity };

      const log = (reason: 'break' | 'loss', message: string) => {
        if (!quality || Date.now() - loggedAt[reason] < LOG_INTERVAL_MS) return;
        loggedAt[reason] = Date.now();
        new Logger('WEB_RTC').warn(`${message}: ${describeVoiceQuality(quality)}`);
      };

      return async () => {
        const transport = getTransport();

        if (transport !== watched) {
          watched = transport;
          quality = null;

          transport?.on('connectionstatechange', (state) => {
            if (transport === watched && (state === 'disconnected' || state === 'failed')) log('break', `Voice (${direction}) is ${state}, before that`);
          });
        }

        if (transport?.connectionState !== 'connected') return;
        const stats = await transport.getStats().catch(() => null);
        if (!stats || transport !== watched) return;
        quality = readVoiceQuality(stats.values(), direction, quality) ?? quality;
        if (quality && quality.lossRate > MAX_LOSS_RATE) log('loss', `Voice (${direction}) loses packets`);
      };
    };

    const readings = [watch('send', () => sendTransportRef.current), watch('recv', () => receiveTransportRef.current)];
    const interval = setInterval(() => readings.forEach((read) => void read()), READ_INTERVAL_MS);
    return () => clearInterval(interval);
  }, [sendTransportRef, receiveTransportRef]);
}
