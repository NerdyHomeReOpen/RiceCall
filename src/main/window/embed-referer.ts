import type { BeforeSendResponse, OnBeforeSendHeadersListenerDetails, WebRequestFilter } from 'electron';

type RequestListener = (details: Pick<OnBeforeSendHeadersListenerDetails, 'url' | 'requestHeaders'>, callback: (response: BeforeSendResponse) => void) => void;

export const YOUTUBE_EMBED_FILTER: WebRequestFilter = { urls: ['https://www.youtube.com/embed/*'], types: ['subFrame'] };

function isYouTubeEmbed(url: string): boolean {
  if (!URL.canParse(url)) return false;
  const { origin, pathname } = new URL(url);
  return origin === 'https://www.youtube.com' && pathname.startsWith('/embed/');
}

// YouTube refuses to play (error 153) without a Referer, and Chromium sends none from the app:// pages of the packaged App.
export function createEmbedRefererListener(getReferer: () => string): RequestListener {
  return ({ url, requestHeaders }, callback) => {
    callback({ requestHeaders: isYouTubeEmbed(url) ? { Referer: getReferer(), ...requestHeaders } : requestHeaders });
  };
}
