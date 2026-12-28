import React from 'react';
import { useTranslation } from 'react-i18next';
import Image from 'next/image';

import { getFormatTimestamp, getFormatTimeDiff } from '@/utils/language';

interface RequestItemProps {
  avatarUrl: string;
  name: string;
  // Only people have an account to show behind their name.
  account?: string;
  sentAt: number;
  content: string;
  // What the list calls the text that came with a request.
  noteTitle: string;
  note: string;
  children?: React.ReactNode;
  onAvatarClick?: () => void;
  onAccept: () => void;
  onReject: () => void;
}

const RequestItem: React.FC<RequestItemProps> = React.memo(({ avatarUrl, name, account, sentAt, content, noteTitle, note, children, onAvatarClick, onAccept, onReject }) => {
  const { t } = useTranslation();

  return (
    <div className="request-item">
      <div className={`shrink-0 w-[30px] h-[30px] mt-[2px] p-px border border-request-avatar-border ${onAvatarClick ? 'cursor-pointer' : ''}`} onClick={onAvatarClick}>
        <Image src={avatarUrl} alt="sender_avatar" width={26} height={26} loading="lazy" draggable="false" />
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex gap-[7px] items-center h-[18px] mb-[5px] text-text-color-secondary">
          <div className="truncate">{name}</div>
          {account && <div className="shrink-0">(@{account})</div>}
          <div className="shrink-0 ml-auto text-request-time" data-tooltip={getFormatTimestamp(sentAt)}>
            {getFormatTimeDiff(sentAt)}
          </div>
        </div>
        <div className="relative px-[8px] pt-[8px] pb-[24px] leading-[17px] text-text-color-quaternary wrap-anywhere bg-request-box border border-request-box-border rounded-[1px]">
          <div>{content}</div>
          <div>
            {noteTitle}: {note}
          </div>
          <div className="request-options">
            <button type="button" className="request-button left" onClick={onAccept}>
              {t('accept')}
            </button>
            <button type="button" className="request-button right" onClick={onReject}>
              {t('reject')}
            </button>
            {children}
          </div>
        </div>
      </div>
    </div>
  );
});

RequestItem.displayName = 'RequestItem';

export default RequestItem;
