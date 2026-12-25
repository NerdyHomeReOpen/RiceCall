import { ipcMain } from 'electron';
import type { Presence } from 'discord-rpc';
import DiscordRPC from 'discord-rpc';

import Logger from '@/utils/logger';

const DISCORD_RPC_CLIENT_ID = '1242441392341516288';
const START_TIMESTAMP = Date.now();

let rpc: DiscordRPC.Client | null = null;

export function updateDiscordPresence(presence: Presence): void {
  if (!rpc) return;
  rpc.setActivity(presence);
}

// The App is quitting: the client is dropped first, so a screen cannot set the presence again.
export async function clearDiscordPresence(): Promise<void> {
  const current = rpc;
  rpc = null;

  await current?.clearActivity().catch((e: unknown) => {
    const errorMessage = e instanceof Error ? e.message : String(e);
    new Logger('DISCORD_RPC').error(`Cannot clear discord presence: ${errorMessage}`);
  });
}

export async function configureDiscordRPC(): Promise<void> {
  DiscordRPC.register(DISCORD_RPC_CLIENT_ID);
  rpc = new DiscordRPC.Client({ transport: 'ipc' });

  rpc = await rpc.login({ clientId: DISCORD_RPC_CLIENT_ID }).catch((e: unknown) => {
    const errorMessage = e instanceof Error ? e.message : String(e);
    new Logger('DISCORD_RPC').error(`Cannot login to discord rpc: ${errorMessage}`);
    return null;
  });
}

export function registerDiscordRPCHandlers(): void {
  ipcMain.on('update-discord-presence', (_, presence: Presence) => {
    presence.startTimestamp = START_TIMESTAMP;
    updateDiscordPresence(presence);
  });
}
