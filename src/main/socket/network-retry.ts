// The part of a Socket.IO client that a new attempt needs.
export type RetrySocket = {
  connected: boolean;
  active: boolean;
  connect: () => unknown;
  disconnect: () => unknown;
  io: { engine: { close: () => unknown } };
};

// A network that comes and goes must not lead to one attempt after the other.
const RETRY_GAP_MS = 5_000;

// Once the network is back, the next attempt need not wait for its time. When it fails, the waits begin anew.
// Gives whether there was an attempt.
export function createNetworkRetry(): (socket: RetrySocket | null) => boolean {
  let triedAt = -Infinity;

  return (socket) => {
    if (!socket) return false;

    // Main Service has ended or refused the connection, which a network that returns does not change. Who has logged in on another device would be pushed out there.
    if (!socket.connected && !socket.active) return false;

    if (Date.now() - triedAt < RETRY_GAP_MS) return false;
    triedAt = Date.now();

    // A connection from before the break is dead, and would show it only when a heartbeat is missing. Closed without a goodbye, the user keeps the channel.
    if (socket.connected) socket.io.engine.close();

    if (!socket.connected) {
      socket.disconnect();
      socket.connect();
    }

    return true;
  };
}
