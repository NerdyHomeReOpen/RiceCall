import React, { useCallback, useEffect, useRef } from 'react';
import { shallowEqual } from 'react-redux';
import { useTranslation } from 'react-i18next';

import * as ipc from '@/main/ipc';

import { useAppSelector } from '@/hooks/useStore';

import { Env } from '@/utils/env';

type ShowMessage = { type: 'ricecall-show:gift'; channelId: string; action: 'heart' | 'flower'; requestId: string };

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function isValidGiftMessage(data: unknown): data is ShowMessage {
  if (!data || typeof data !== 'object') return false;
  const candidate = data as Partial<ShowMessage>;
  const isGiftType = candidate.type === 'ricecall-show:gift';
  const isSupportedAction = candidate.action === 'heart' || candidate.action === 'flower';
  const hasValidRequestId = typeof candidate.requestId === 'string' && UUID_PATTERN.test(candidate.requestId);
  return isGiftType && isSupportedAction && hasValidRequestId;
}

const ShowFrame: React.FC = React.memo(() => {
  const { i18n } = useTranslation();
  const frameRef = useRef<HTMLIFrameElement>(null);
  const channelId = useAppSelector((state) => state.currentChannel.data.channelId, shallowEqual);
  const channelIdRef = useRef(channelId);
  channelIdRef.current = channelId;
  const showUrl = Env.get().SHOW_PUBLIC_URL;
  const showOrigin = new URL(showUrl).origin;

  const postToShow = useCallback(
    (message: unknown) => {
      frameRef.current?.contentWindow?.postMessage(message, showOrigin);
    },
    [showOrigin],
  );

  const sendViewer = useCallback(async () => {
    const activeChannelId = channelIdRef.current;
    if (!activeChannelId) return;

    try {
      const { viewer } = await ipc.socket.emit('showViewer', { channelId: activeChannelId });
      if (activeChannelId === channelIdRef.current) postToShow({ type: 'ricecall-show:viewer', channelId: activeChannelId, viewer });
    } catch {
      // Show can keep displaying the public channel stream while the socket reconnects.
    }
  }, [postToShow]);

  useEffect(() => {
    void sendViewer();
    const timer = setInterval(() => void sendViewer(), 15_000);
    return () => clearInterval(timer);
  }, [channelId, sendViewer]);

  useEffect(() => {
    const offConnect = ipc.socket.on('connect', () => void sendViewer());
    const offDisconnect = ipc.socket.on('disconnect', () => postToShow({ type: 'ricecall-show:viewer', channelId: channelIdRef.current, viewer: null }));

    return () => {
      offConnect();
      offDisconnect();
    };
  }, [postToShow, sendViewer]);

  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      if (event.origin !== showOrigin || event.source !== frameRef.current?.contentWindow) return;
      if (!isValidGiftMessage(event.data)) return;
      const message = event.data;
      const activeChannelId = channelIdRef.current;
      if (!activeChannelId || message.channelId !== activeChannelId) return;
      const { action, requestId } = message;

      void ipc.socket.emit('showGift', { channelId: activeChannelId, action, requestId }).then(
        ({ viewer }) => {
          if (activeChannelId !== channelIdRef.current) return;
          postToShow({ type: 'ricecall-show:viewer', channelId: activeChannelId, viewer });
          postToShow({ type: 'ricecall-show:gift-result', channelId: activeChannelId, requestId, ok: true });
        },
        (error: unknown) => {
          if (activeChannelId !== channelIdRef.current) return;
          postToShow({ type: 'ricecall-show:gift-result', channelId: activeChannelId, requestId, ok: false, error: error instanceof Error ? error.message : 'SHOW_GIFT_FAILED' });
          void sendViewer();
        },
      );
    };

    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [showOrigin, postToShow, sendViewer]);

  const src = new URL(showUrl);
  if (channelId) src.searchParams.set('channelId', channelId);

  // Show renders in the App's interface language; changing it reloads the frame.
  src.searchParams.set('locale', i18n.language);

  return <iframe key={channelId} ref={frameRef} id="showFrame" src={src.toString()} height="100%" width="100%" onLoad={() => void sendViewer()} />;
});

ShowFrame.displayName = 'ShowFrame';

export default ShowFrame;
