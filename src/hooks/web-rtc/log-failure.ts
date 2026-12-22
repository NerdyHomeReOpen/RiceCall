import Logger from '@/utils/logger';

// For the calls that timers and event callbacks start: nothing awaits them, so a rejection would otherwise go unnoticed.
export function logFailure(action: string): (e: unknown) => void {
  return (e) => new Logger('WEB_RTC').error(`${action} failed: ${e instanceof Error ? e.message : String(e)}`);
}
