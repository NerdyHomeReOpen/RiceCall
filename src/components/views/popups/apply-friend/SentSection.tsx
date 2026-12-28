import React from 'react';
import { useTranslation } from 'react-i18next';
import Image from 'next/image';

import type * as Types from '@/types';

import { DEFAULT_USER_AVATAR_URL } from '@/constants';

interface SentSectionProps {
  receiver: Types.User;
  onReceiverNameClick: () => void;
  onModifyButtonClick: () => void;
  onConfirmButtonClick: () => void;
}

const SentSection: React.FC<SentSectionProps> = React.memo(({ receiver, onReceiverNameClick, onModifyButtonClick, onConfirmButtonClick }) => {
  const { t } = useTranslation();

  return (
    <>
      <div className="popup-body">
        <div className="dialog-form pt-[15px]">
          <div className="label">{t('apply-friend-label')}</div>
          <div className="flex min-h-[50px] pl-[5px]">
            <div className="dialog-avatar">
              <Image src={receiver.avatarUrl || DEFAULT_USER_AVATAR_URL} alt="receiver_avatar" width={40} height={40} loading="lazy" draggable="false" />
            </div>
            <div className="flex flex-1 flex-col gap-[5px] min-w-0 pl-[10px]">
              <div className="label link-text text-text-color" onClick={onReceiverNameClick}>
                {receiver.name}
              </div>
              <div className="label text-text-popup-hint">{receiver.displayId}</div>
            </div>
          </div>
          <div className="h-px bg-popup-line" />
          <div className="label mt-[12px] ml-[5px] text-text-popup-hint">{t('friend-application-sent')}</div>
        </div>
      </div>
      <div className="popup-footer large">
        <div className="button min-w-[80px]" onClick={onModifyButtonClick}>
          {t('modify')}
        </div>
        <div className="button" onClick={onConfirmButtonClick}>
          {t('confirm')}
        </div>
      </div>
    </>
  );
});

SentSection.displayName = 'SentSection';

export default SentSection;
