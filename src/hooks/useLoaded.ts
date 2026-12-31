import { useEffect, useState } from 'react';

import type { ApiResult } from '@/shared/http';

import type * as Types from '@/types';

import * as ipc from '@/main/ipc';

import Logger from '@/utils/logger';

import { useAppSelector } from './useStore';

// What a window shows of a record: the one that the App holds or, without one, the answer of `read`, asked once the window is open.
// undefined until it is known, and when it could not be read; null when there is none. It stays as it was first, so nothing changes under the hands of the user.
export function useLoaded<Query, T>(read: (query: Query) => Promise<ApiResult<T>>, query: Query | null, held?: NoInfer<T> | null): T | undefined {
  const [loaded, setLoaded] = useState<{ question: string; value: T } | null>(null);

  // A desktop window gets the data of the App a moment after it has opened, and the user is always part of it.
  const isStoreFilled = useAppSelector((state) => state.user.data.userId !== '');

  const question = query && JSON.stringify(query);
  const isKnown = loaded !== null && loaded.question === question;
  const isHeld = !!held;
  if (question && held && !isKnown) setLoaded({ question, value: held });

  useEffect(() => {
    if (!question || isKnown || isHeld || !isStoreFilled) return;
    let isCurrent = true;

    void read(JSON.parse(question)).then((result) => {
      if (!isCurrent) return;

      if (result.ok) setLoaded({ question, value: result.data });
      else new Logger('WINDOW').warn(`Reading ${question} failed: ${result.error.message}`);
    });

    return () => {
      isCurrent = false;
    };
  }, [read, question, isKnown, isHeld, isStoreFilled]);

  if (isKnown) return loaded.value;
  return question && held ? held : undefined;
}

const fetchMyServer: (query: { userId: string; serverId: string }) => Promise<ApiResult<Types.MyServer | null>> = (query) => ipc.api.fetchServer(query);

// The App keeps the group that the user is in, and its channels, as Main Service answers them.
export function useLoadedServer(userId: string, serverId: string): Types.MyServer | null | undefined {
  const currentServer = useAppSelector((state) => state.currentServer.data);
  return useLoaded(fetchMyServer, { userId, serverId }, currentServer.serverId === serverId ? currentServer : null);
}

// Without a channel to ask for there is nothing to read.
export function useLoadedChannel(userId: string, serverId: string, channelId: string | undefined): Types.MyChannel | null | undefined {
  const channel = useAppSelector((state) => state.channels.data.find((c) => c.channelId === channelId && c.serverId === serverId));
  return useLoaded(ipc.api.fetchChannel, channelId ? { userId, serverId, channelId } : null, channel);
}
