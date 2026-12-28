import { Node } from '@tiptap/core';

import { getTwitchUrl, getVideoStyle, readVideoSize } from '@/utils/tag-converter';
import type { VideoSite } from '@/utils/tag-converter';

// What an editor shows for a video. It is written back as <yt>, <tw> or <kick> by toTags.
function createEmbedNode(site: VideoSite, getUrl: (embedId: string) => string) {
  return Node.create({
    name: site,
    group: 'block',
    atom: true,
    addAttributes() {
      return { embedId: {}, width: { default: null }, height: { default: null } };
    },
    parseHTML() {
      return [
        {
          tag: `iframe[data-${site}]`,
          getAttrs: (element) => ({
            embedId: element.getAttribute(`data-${site}`),
            ...readVideoSize(element.getAttribute('width'), element.getAttribute('height')),
          }),
        },
      ];
    },
    renderHTML({ node: { attrs } }) {
      const size = readVideoSize(attrs.width, attrs.height);

      return [
        'iframe',
        {
          src: getUrl(attrs.embedId),
          [`data-${site}`]: attrs.embedId,
          allowfullscreen: 'true',
          class: 'markdown-embed-video',
          ...(size && { ...size, style: getVideoStyle(size) }),
        },
      ];
    },
  });
}

// YouTube does not start by itself here, unlike in an announcement that is shown.
export const YouTubeNode = createEmbedNode('yt', (embedId) => `https://www.youtube.com/embed/${embedId}`);

export const TwitchNode = createEmbedNode('tw', getTwitchUrl);
export const KickNode = createEmbedNode('kick', (embedId) => `https://player.kick.com/${embedId}`);
