import React from 'react';
import { useTranslation } from 'react-i18next';
import Image from 'next/image';

import type * as Types from '@/types';

import { DEFAULT_USER_AVATAR_URL } from '@/constants';

import { REQUEST_NOTE_MAX_LENGTH } from '@/shared/limits';

interface EditSectionProps {
  receiver: Types.User;
  applicationDescription: string;
  onReceiverNameClick: () => void;
  onApplicationDescriptionChange: (e: React.ChangeEvent<HTMLTextAreaElement>) => void;
  onSubmitButtonClick: () => void;
  onCancelButtonClick: () => void;
}

const EditSection: React.FC<EditSectionProps> = React.memo(({ receiver, applicationDescription, onReceiverNameClick, onApplicationDescriptionChange, onSubmitButtonClick, onCancelButtonClick }) => {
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
          <div className="flex flex-col gap-[5px] pt-[12px] pl-[5px]">
            <div className="label">{t('note')}</div>
            <textarea className="field w-auto h-[40px] ml-[2px]" maxLength={REQUEST_NOTE_MAX_LENGTH} value={applicationDescription} onChange={onApplicationDescriptionChange} />
            <div className="label self-end text-text-popup-hint">{t('input-max-length', { max: REQUEST_NOTE_MAX_LENGTH })}</div>
          </div>
        </div>
      </div>
      <div className="popup-footer large">
        <div className="button min-w-[80px]" onClick={onSubmitButtonClick}>
          {t('send-request')}
        </div>
        <div className="button" onClick={onCancelButtonClick}>
          {t('cancel')}
        </div>
      </div>
    </>
  );
});

EditSection.displayName = 'EditSection';

export default EditSection;
