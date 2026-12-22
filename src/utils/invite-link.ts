import { Env } from './env';

// Announcements and messages written before the domain changed still link to ricecall.com.tw.
const PRODUCTION_HOSTS = ['ricecall.com', 'ricecall.com.tw'];

export function isInviteLink(href: string): boolean {
  if (!URL.canParse(href)) return false;
  const { protocol, host, pathname } = new URL(href);
  const isWebUrl = protocol === 'https:' || protocol === 'http:';
  if (!isWebUrl || pathname !== '/join') return false;
  const websiteUrl = Env.get().WEBSITE_PUBLIC_URL;
  const isCurrentWebsite = URL.canParse(websiteUrl) && new URL(websiteUrl).host === host;
  return isCurrentWebsite || PRODUCTION_HOSTS.includes(host);
}
