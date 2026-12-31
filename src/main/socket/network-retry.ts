// The part of a Socket.IO client that a new attempt needs.
export type RetrySocket = {
  connected: boolean;
  connect: () => unknown;
  disconnect: () => unknown;
  io: { engine: { close: () => unknown } };
};

// A network that comes and goes must not lead to one attempt after the other.
const RETRY_GAP_MS = 5_000;

// Once the system says that the network is back, the next attempt need not wait for its time. When it fails, the waits begin anew.
export function createNetworkRetry(): (socket: RetrySocket | null) => void {
  let triedAt = -Infinity;

  return (socket) => {
    if (!socket || Date.now() - triedAt < RETRY_GAP_MS) return;
    triedAt = Date.now();

    // A connection from before the break is dead, and would show it only when a heartbeat is missing. Closed without a goodbye, the user keeps the channel.
    if (socket.connected) socket.io.engine.close();

    if (socket.connected) return;
    socket.disconnect();
    socket.connect();
  };
}
