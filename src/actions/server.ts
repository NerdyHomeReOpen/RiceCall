import type * as Types from '@/types';

import * as ipc from '@/main/ipc';

import { findServerByDisplayId } from '@/utils/find-server';
import { showFailure } from '@/utils/show-failure';

export async function selectServerByDisplayId(serverDisplayId: Types.Server['displayId']): Promise<void> {
  const result = await ipc.api.searchServer({ query: serverDisplayId });
  if (!result.ok) return showFailure(result.error);
  const server = findServerByDisplayId(result.data, serverDisplayId);
  if (!server) return showFailure({ status: 404, message: 'message:server-not-found' });
  ipc.server.select({ serverDisplayId, serverId: server.serverId, sentAt: Date.now() });
}
