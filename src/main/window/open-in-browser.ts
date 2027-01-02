import { shell } from 'electron';

// Only web addresses leave the App, the same links official announcements allow.
export function openInBrowser(url: string): void {
  if (URL.canParse(url) && ['http:', 'https:'].includes(new URL(url).protocol)) void shell.openExternal(url);
}
