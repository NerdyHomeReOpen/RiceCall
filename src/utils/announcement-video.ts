import { createVideoTag, findVideo, getEmbedUrl, readVideoSize } from '@/utils/tag-converter';
import type { Video, VideoSite, VideoSize } from '@/utils/tag-converter';

// An announcement as its editor shows it: one video has a field of its own, and further ones stay in the text.
export type AnnouncementParts = { video: Video | null; text: string };

export type VideoForm = { link: string; isAutoSize: boolean; width: string; height: string };

const YOUTUBE_HOSTS = ['youtube.com', 'www.youtube.com', 'm.youtube.com', 'music.youtube.com'];
const SHORT_YOUTUBE_HOSTS = ['youtu.be', 'www.youtu.be'];
const TWITCH_HOSTS = ['twitch.tv', 'www.twitch.tv', 'm.twitch.tv'];
const KICK_HOSTS = ['kick.com', 'www.kick.com'];
const YOUTUBE_PATHS = ['shorts', 'live', 'embed'];
const DEFAULT_WIDTH = 400;
const DEFAULT_HEIGHT = 300;

function findVideoInUrl({ hostname, pathname, searchParams }: URL): { site: VideoSite; id: string | null } | null {
  const [first, second, ...others] = pathname.split('/').filter(Boolean);
  const only = second ? null : first;
  if (SHORT_YOUTUBE_HOSTS.includes(hostname)) return { site: 'yt', id: only };
  if (TWITCH_HOSTS.includes(hostname)) return { site: 'tw', id: only };
  if (KICK_HOSTS.includes(hostname)) return { site: 'kick', id: only };
  if (!YOUTUBE_HOSTS.includes(hostname)) return null;
  if (only === 'watch') return { site: 'yt', id: searchParams.get('v') };
  return { site: 'yt', id: YOUTUBE_PATHS.includes(first) && !others.length ? second : null };
}

export function parseVideoUrl(link: string): Pick<Video, 'site' | 'id'> | null {
  const address = link.trim();
  const url = /^[a-z][a-z\d+.-]*:\/\//i.test(address) ? address : `https://${address}`;
  if (!/^https?:/i.test(url) || !URL.canParse(url)) return null;
  const { site, id } = findVideoInUrl(new URL(url)) ?? {};
  return site && id && getEmbedUrl(site, id) ? { site, id } : null;
}

const VIDEO_URLS: Record<VideoSite, (id: string) => string> = {
  yt: (id) => `https://www.youtube.com/watch?v=${id}`,
  tw: (id) => `https://www.twitch.tv/${id}`,
  kick: (id) => `https://kick.com/${id}`,
};

export function getVideoUrl({ site, id }: Pick<Video, 'site' | 'id'>): string {
  return VIDEO_URLS[site](id);
}

export function toVideoForm(video: Video | null): VideoForm {
  const { width, height } = video?.size ?? { width: DEFAULT_WIDTH, height: DEFAULT_HEIGHT };
  return { link: video ? getVideoUrl(video) : '', isAutoSize: !video?.size, width: `${width}`, height: `${height}` };
}

function readFormSize({ width, height }: VideoForm): VideoSize | null {
  return readVideoSize(width || DEFAULT_WIDTH, height || DEFAULT_HEIGHT);
}

export function readVideoForm(form: VideoForm): Video | null {
  const video = parseVideoUrl(form.link);
  return video && { ...video, size: form.isAutoSize ? null : readFormSize(form) };
}

export function isVideoFormValid({ link }: VideoForm): boolean {
  return !link.trim() || !!parseVideoUrl(link);
}

// The form as it is saved: with the nearest size that is allowed.
export function limitVideoForm(form: VideoForm): VideoForm {
  const size = readFormSize(form);
  return size ? { ...form, width: `${size.width}`, height: `${size.height}` } : form;
}

export function splitAnnouncement(announcement: string): AnnouncementParts {
  const found = findVideo(announcement);
  if (!found) return { video: null, text: announcement };
  const { video, tag, index } = found;
  return { video, text: announcement.slice(0, index) + announcement.slice(index + tag.length) };
}

// Markdown on the line of a tag is not formatted, so a text that was written in Markdown starts below an empty line.
export function joinAnnouncement({ video, text }: AnnouncementParts): string {
  if (!video) return text;
  return createVideoTag(video) + (/^(<|\s|$)/.test(text) ? '' : '\n\n') + text;
}
