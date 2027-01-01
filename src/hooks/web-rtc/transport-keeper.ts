import type * as mediasoupClient from 'mediasoup-client';

import * as Store from '@/store';

import Logger from '@/utils/logger';

export type Attempt = {
  // False once the connection is no longer wanted, or another attempt has begun.
  isCurrent: () => boolean;
  watch: (transport: mediasoupClient.types.Transport) => void;
};

type OpenTransport = (attempt: Attempt) => Promise<void>;
type Timer = ReturnType<typeof setTimeout>;

// The last one repeats until the break is over.
const RETRY_DELAYS_MS = [2000, 4000, 6000];

const CONNECT_TIMEOUT_MS = 10_000;

export function getRetryDelay(failureCount: number): number {
  return RETRY_DELAYS_MS[Math.min(failureCount, RETRY_DELAYS_MS.length - 1)];
}

// The first failures are written down in full, so a break of hours does not fill the log.
export function isFailureLogged(failureCount: number): boolean {
  return failureCount <= RETRY_DELAYS_MS.length;
}

// Keeps one direction of the voice connected from start to stop. Whatever ends the connection, or keeps it from being made, leads to the next attempt.
export class TransportKeeper {
  private open: OpenTransport | null = null;
  private attemptId = 0;
  private failureCount = 0;
  private isOpen = false;
  private isConnected = false;
  private retryTimer: Timer | null = null;
  private connectTimer: Timer | null = null;
  constructor(private readonly direction: 'send' | 'recv') {}

  public async start(open: OpenTransport): Promise<void> {
    this.open = open;
    this.failureCount = 0;
    await this.attempt();
  }

  public stop(): void {
    this.open = null;
    this.attemptId++;
    this.clearTimers();
  }

  // After the first attempts only the line of retryLater is left.
  public isQuiet(): boolean {
    return !isFailureLogged(this.failureCount);
  }

  public log(message: string): void {
    if (!this.isQuiet()) new Logger('WEB_RTC').info(message);
  }

  private async attempt(): Promise<void> {
    const { open } = this;
    if (!open) return;
    this.clearTimers();
    const attemptId = ++this.attemptId;
    const isCurrent = () => this.attemptId === attemptId;
    this.isOpen = false;
    this.isConnected = false;

    try {
      await open({ isCurrent, watch: (transport) => this.watch(transport, isCurrent) });
      if (!isCurrent()) return;
      this.isOpen = true;
      this.endRetries();
    } catch (e) {
      if (isCurrent()) this.retryLater(e instanceof Error ? e.message : String(e));
    }
  }

  private watch(transport: mediasoupClient.types.Transport, isCurrent: () => boolean): void {
    transport.on('connectionstatechange', (state) => {
      this.log(`${this.direction} transport connection state = ${state}`);
      if (!isCurrent()) return;
      this.isConnected = state === 'connected';

      if (this.isConnected) {
        this.clearTimers();
        this.endRetries();
      } else if (state === 'connecting') this.connectTimer ??= setTimeout(() => this.retryLater(`not connected after ${CONNECT_TIMEOUT_MS}ms`), CONNECT_TIMEOUT_MS);
      else if (state === 'disconnected' || state === 'failed' || state === 'closed') this.retryLater(state);
    });
  }

  // A connected transport is not enough: Main Service can still refuse the voice on it.
  private endRetries(): void {
    if (!this.isOpen || !this.isConnected || this.failureCount === 0) return;
    new Logger('WEB_RTC').info(`${this.direction} transport is back after ${this.failureCount} attempts`);
    this.failureCount = 0;
  }

  // The transport stays as it is until then, since the browser can still bring it back.
  private retryLater(reason: string): void {
    if (this.retryTimer) return;
    const delay = getRetryDelay(this.failureCount);
    this.failureCount++;
    new Logger('WEB_RTC').warn(`Retrying ${this.direction} transport in ${delay}ms (attempt ${this.failureCount}): ${reason}`);
    this.waitForRetry(delay);
  }

  // Without the socket nothing can be asked for. Once it is back, joinSfuChannel starts the voice anew, mostly before this timer ends.
  private waitForRetry(delay: number): void {
    this.retryTimer = setTimeout(() => {
      if (Store.store.getState().socket.isSocketConnected) void this.attempt();
      else this.waitForRetry(delay);
    }, delay);
  }

  private clearTimers(): void {
    if (this.retryTimer) clearTimeout(this.retryTimer);
    if (this.connectTimer) clearTimeout(this.connectTimer);
    this.retryTimer = null;
    this.connectTimer = null;
  }
}
