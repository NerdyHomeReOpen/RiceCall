import { useEffect } from 'react';

import * as ipc from '@/main/ipc';

import { selectServerByDisplayId } from '@/actions';

import { useAppSelector } from './useStore';

// Follows an invitation link, also one that was opened before the App, the login or the connection.
export function useDeepLink(): void {
  const isReady = useAppSelector((state) => state.user.data.userId !== '' && state.socket.isSocketConnected);

  useEffect(() => {
    if (!isReady) return;

    const follow = () => {
      const serverDisplayId = ipc.deepLink.take();
      if (serverDisplayId) void selectServerByDisplayId(serverDisplayId);
    };

    follow();
    return ipc.deepLink.onWaiting(follow);
  }, [isReady]);
}
