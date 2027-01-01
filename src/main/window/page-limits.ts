const OWN_PERMISSIONS = new Set(['clipboard-sanitized-write', 'display-capture', 'fullscreen', 'media', 'notifications', 'speaker-selection']);

// What the videos in announcements and messages use.
const EMBED_PERMISSIONS = new Set(['clipboard-sanitized-write', 'fullscreen', 'mediaKeySystem']);

// The origin of an app:// address is always "null", so its parts are compared.
function isOwnPage(url: string, baseUri: string): boolean {
  if (!URL.canParse(url)) return false;
  const page = new URL(url);
  const own = new URL(baseUri);
  return page.protocol === own.protocol && page.host === own.host;
}

export function createNavigationHandler(baseUri: string): (event: { url: string; preventDefault: () => void }) => void {
  return (event) => {
    if (!isOwnPage(event.url, baseUri)) event.preventDefault();
  };
}

export function isPermissionGiven(permission: string, { isMainFrame }: { isMainFrame: boolean }): boolean {
  return (isMainFrame ? OWN_PERMISSIONS : EMBED_PERMISSIONS).has(permission);
}
