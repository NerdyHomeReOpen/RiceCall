import { useEffect, useState } from 'react';

import type * as Types from '@/types';

import * as ipc from '@/main/ipc';

// The group with this ID, or null until it is read: a click on it must never lead to the one before.
export function useServerOf(serverId: string | null): Types.Server | null {
  const [server, setServer] = useState<Types.Server | null>(null);

  useEffect(() => {
    if (!serverId) return;
    let isCurrent = true;

    ipc.api.fetchServer({ serverId }).then((result) => {
      if (isCurrent && result.ok) setServer(result.data);
    });

    return () => {
      isCurrent = false;
    };
  }, [serverId]);

  return server?.serverId === serverId ? server : null;
}
