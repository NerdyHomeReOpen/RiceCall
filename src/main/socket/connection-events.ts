import type { Socket } from 'socket.io-client';

import type { ConnectionEvents } from '@/shared/main-service-socket';

import Logger from '@/utils/logger';

const ANSWER_TIMEOUT_MS = 5000;

type Heartbeat = ConnectionEvents['heartbeat'];

// As Socket.IO sends them: the answer comes to a function behind the payload.
type ConnectionSocket = Socket<
  Record<string, never>,
  {
    heartbeat: (payload: Parameters<Heartbeat>[0], onAnswer: (answer: ReturnType<Heartbeat>) => void) => void;
    disconnectUser: ConnectionEvents['disconnectUser'];
  }
>;

export function sendHeartbeat(socket: Pick<ConnectionSocket, 'timeout'>, seq: number, onAnswer: (heartbeat: { seq: number; latency: number }) => void): void {
  const start = Date.now();

  socket.timeout(ANSWER_TIMEOUT_MS).emit('heartbeat', { seq }, (e, answer) => {
    if (e) {
      new Logger('SOCKET').warn(`Heartbeat ${seq} timeout`);
      return;
    }

    const latency = Date.now() - start;
    new Logger('SOCKET').info(`ACK for #${answer.seq} in ${latency} ms`);
    onAnswer({ seq: answer.seq, latency });
  });
}

// Without it the user stays in the channel until Main Service gives up on the connection.
export function sendGoodbye(socket: Pick<ConnectionSocket, 'emit'>): void {
  socket.emit('disconnectUser');
}
