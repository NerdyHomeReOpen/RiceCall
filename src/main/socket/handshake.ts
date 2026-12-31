import { getToken } from '@/api';

import packageJson from '../../../package.json' with { type: 'json' };

// Socket.IO asks for it at the start of every connection, so one that begins again brings the newest token.
// Main Service checks the version each time with the same rule as login, so an App left open past a required update is told to update.
export function giveHandshake(send: (handshake: { token: string | null; version: string }) => void): void {
  send({ token: getToken(), version: packageJson.version });
}
