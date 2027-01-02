import React from 'react';
import Image from 'next/image';
import { useTranslation } from 'react-i18next';

import type * as Types from '@/types';

import { getFormatFileSize } from '@/utils/language';

const PICTURE_MAX_SIZE = 300;

interface MessageAttachmentsProps {
  attachments: Types.Attachment[];
}

const MessageAttachments: React.FC<MessageAttachmentsProps> = React.memo(({ attachments }) => {
  const { t } = useTranslation();

  return attachments.map(({ attachmentId, url, fileName, sizeBytes, width, height }) => {
    if (!url) {
      return (
        <div key={attachmentId} className="text-text-color-quinary">
          {t('attachment-expired')}
        </div>
      );
    }

    if (width && height) {
      const scale = Math.min(1, PICTURE_MAX_SIZE / width, PICTURE_MAX_SIZE / height);

      return (
        <a key={attachmentId} className="max-w-full" href={url} target="_blank" rel="noreferrer">
          <Image className="block max-w-full h-auto" src={url} alt={fileName} width={Math.ceil(width * scale)} height={Math.ceil(height * scale)} loading="lazy" draggable="false" />
        </a>
      );
    }

    return (
      <div key={attachmentId} className="flex gap-[8px] items-center w-[260px] max-w-full p-[8px] bg-card-background border border-card-border rounded-[3px]">
        <div className="shrink-0 w-[30px] h-[30px] bg-[url('/im/Fileshare.png')]" />
        <div className="flex-1 min-w-0 leading-[16px]">
          <div className="truncate" data-tooltip={fileName}>
            {fileName}
          </div>
          <div className="text-text-color-quinary">{getFormatFileSize(sizeBytes)}</div>
        </div>
        <a
          className="flex shrink-0 gap-[2px] items-center text-text-link hover:underline before:w-[16px] before:h-[16px] before:content-[''] before:bg-[url('/im/fileReceive.png')]"
          href={url}
          target="_blank"
          rel="noreferrer"
        >
          {t('attachment-download')}
        </a>
      </div>
    );
  });
});

MessageAttachments.displayName = 'MessageAttachments';

export default MessageAttachments;
