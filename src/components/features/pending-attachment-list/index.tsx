import React from 'react';
import Image from 'next/image';
import { useTranslation } from 'react-i18next';

import type { PendingAttachment } from '@/hooks/useAttachments';

import { getFormatFileSize } from '@/utils/language';

const STATUS_PICTURES: Record<PendingAttachment['status'], string> = {
  waiting: '',
  uploading: "bg-[url('/im/fileSend.png')]",
  uploaded: "bg-[url('/im/fileSucceed.png')]",
  failed: "bg-[url('/im/fileError.png')]",
};

interface PendingAttachmentListProps {
  items: PendingAttachment[];
  isSending: boolean;
  onRemove: (id: number) => void;
}

const PendingAttachmentList: React.FC<PendingAttachmentListProps> = React.memo(({ items, isSending, onRemove }) => {
  const { t } = useTranslation();
  if (items.length === 0) return null;

  return (
    <div className="flex shrink-0 flex-wrap gap-[4px] max-h-[96px] p-[4px] overflow-y-auto">
      {items.map(({ id, file, fileName, previewUrl, status, progressPercent }) => (
        <div key={id} className="flex gap-[6px] items-center w-[224px] h-[42px] px-[5px] bg-card-background border border-card-border rounded-[3px]">
          {previewUrl ? (
            <Image className="shrink-0 w-[30px] h-[30px] object-cover" src={previewUrl} alt="" width={30} height={30} draggable="false" />
          ) : (
            <div className="shrink-0 w-[30px] h-[30px] bg-[url('/im/Fileshare.png')]" />
          )}
          <div className="flex-1 min-w-0 leading-[16px]">
            <div className="truncate" data-tooltip={fileName}>
              {fileName}
            </div>
            {isSending ? (
              <div className="relative w-[136px] h-[10px] my-[3px] bg-[url('/im/transferbar.png')] bg-position-[0_-13px]" role="progressbar" aria-valuenow={progressPercent}>
                <div className="absolute top-[2px] left-0 h-[6px] bg-[url('/im/transferbar.png')] bg-position-[0_-3px]" style={{ width: `${progressPercent}%` }} />
              </div>
            ) : (
              <div className="text-text-color-quinary">{getFormatFileSize(file.size)}</div>
            )}
          </div>
          <div className={`shrink-0 w-[16px] h-[16px] ${STATUS_PICTURES[status]}`} />
          {!isSending && (
            <button
              type="button"
              className="shrink-0 w-[11px] h-[10px] cursor-pointer bg-transparent bg-[url('/im/FileClose.png')] bg-no-repeat bg-position-[0_0] hover:bg-position-[-11px_0]"
              aria-label={t('attachment-remove')}
              data-tooltip={t('attachment-remove')}
              onClick={() => onRemove(id)}
            />
          )}
        </div>
      ))}
    </div>
  );
});

PendingAttachmentList.displayName = 'PendingAttachmentList';

export default PendingAttachmentList;
