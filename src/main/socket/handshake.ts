import packageJson from '../../../package.json' with { type: 'json' };

// Main Service checks the version at every handshake with the same rule as login, so an App left open past a required update is told to update.
export function handshakeQuery(token: string): { token: string; version: string } {
  return { token, version: packageJson.version };
}
