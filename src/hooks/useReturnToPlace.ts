import { useEffect } from 'react';

import { Permission } from '@/types';

import * as ipc from '@/main/ipc';

import * as Store from '@/store';

import { useLoading } from '@/providers/Loading';

import { createReturnTracker } from '@/utils/return-to-place';

async function enterChannel({ serverId, channelId }: { serverId: string; channelId: string }): Promise<void> {
  const { user, servers } = Store.store.getState();
  const { userId, globalPermissionLevel } = user.data;
  const result = await ipc.api.fetchChannel({ userId, serverId, channelId });
  if (!result.ok || !result.data) return;
  const { visibility, properties } = result.data;
  const serverPermissionLevel = servers.data.find((server) => server.serverId === serverId)?.properties.serverPermissionLevel ?? Permission.Guest;
  const isPasswordNeeded = visibility === 'private' && Math.max(globalPermissionLevel, serverPermissionLevel, properties.channelPermissionLevel) < Permission.ChannelMod;
  if (!isPasswordNeeded) ipc.socket.send('connectChannel', { serverId, channelId });
}

// Takes the user back to the group and the channel that a long break has taken them out of.
export function useReturnToPlace(): void {
  const { loadServer } = useLoading();

  useEffect(() => {
    const tracker = createReturnTracker({
      getPlace: () => {
        const { user, currentServer } = Store.store.getState();
        const { currentServerId: serverId, currentChannelId: channelId } = user.data;
        return serverId ? { serverId, channelId, displayId: currentServer.data.specialId || currentServer.data.displayId } : null;
      },
      enterServer: loadServer,
      enterChannel: (place) => void enterChannel(place),
    });

    const unsubscribes = [
      ipc.deepLink.onWaiting(tracker.forget),
      ipc.socket.on('disconnect', tracker.lose),
      ipc.socket.on('userUpdate', (...args) => args.forEach(({ update }) => tracker.hear(update))),
    ];

    return () => unsubscribes.forEach((unsubscribe) => unsubscribe());
  }, [loadServer]);
}
