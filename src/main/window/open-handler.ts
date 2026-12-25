type WindowOpenHandler = (details: { url: string }) => { action: 'deny' };

function isWebUrl(url: string): boolean {
  return URL.canParse(url) && ['http:', 'https:'].includes(new URL(url).protocol);
}

// Only web addresses leave the App, the same links official announcements allow.
export function createWindowOpenHandler(openExternal: (url: string) => unknown): WindowOpenHandler {
  return ({ url }) => {
    if (isWebUrl(url)) openExternal(url);
    return { action: 'deny' };
  };
}
