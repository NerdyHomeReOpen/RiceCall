import React from 'react';
import { useTranslation } from 'react-i18next';
import Image from 'next/image';

import type * as Types from '@/types';

import { DEFAULT_USER_AVATAR_URL } from '@/constants';

import { REQUEST_NOTE_MAX_LENGTH } from '@/shared/limits';

interface SendSectionProps {
  isReady: boolean;
  receiver: Types.User | null | undefined;
  friendGroups: Types.MyFriendGroup[];
  friendGroupId: string;
  applicationDescription: string;
  onReceiverNameClick: () => void;
  onFriendGroupIdChange: (e: React.ChangeEvent<HTMLSelectElement>) => void;
  onApplicationDescriptionChange: (e: React.ChangeEvent<HTMLTextAreaElement>) => void;
  onCreateFriendGroupButtonClick: () => void;
  onSubmitButtonClick: () => void;
  onCancelButtonClick: () => void;
}

const SendSection: React.FC<SendSectionProps> = React.memo(
  ({
    isReady,
    receiver,
    friendGroups,
    applicationDescription,
    onReceiverNameClick,
    onFriendGroupIdChange,
    onApplicationDescriptionChange,
    onCreateFriendGroupButtonClick,
    onSubmitButtonClick,
    onCancelButtonClick,
  }) => {
    const { t } = useTranslation();

    return (
      <>
        <div className="popup-body" inert={!isReady}>
          <div className="dialog-form pt-[15px]">
            <div className="label">{t('apply-friend-label')}</div>
            <div className="flex min-h-[50px] pl-[5px]">
              <div className="dialog-avatar">
                {receiver && <Image src={receiver.avatarUrl || DEFAULT_USER_AVATAR_URL} alt="receiver_avatar" width={40} height={40} loading="lazy" draggable="false" />}
              </div>
              <div className="flex flex-1 flex-col gap-[5px] min-w-0 pl-[10px]">
                <div className="label link-text text-text-color" onClick={onReceiverNameClick}>
                  {receiver?.name ?? '\u00a0'}
                </div>
                <div className="label text-text-popup-hint">{receiver?.displayId ?? '\u00a0'}</div>
              </div>
            </div>
            <div className="h-px bg-popup-line" />
            <div className="flex flex-col gap-[5px] pt-[12px] pl-[5px]">
              <div className="label">{t('select-friend-group')}</div>
              <div className="flex gap-[10px] items-center">
                <div className="select-box shrink-9999 w-[180px] min-w-[100px]">
                  <select onChange={onFriendGroupIdChange}>
                    <option value={''}>{t('none')}</option>
                    {friendGroups.map((group) => (
                      <option key={group.friendGroupId} value={group.friendGroupId}>
                        {group.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="link-text relative -top-[2px] text-text-popup-link" onClick={onCreateFriendGroupButtonClick}>
                  {t('create-friend-group')}
                </div>
              </div>
              <div className="label mt-[5px]">{t('note')}</div>
              <textarea className="field w-auto h-[40px] ml-[2px]" maxLength={REQUEST_NOTE_MAX_LENGTH} value={applicationDescription} onChange={onApplicationDescriptionChange} />
              <div className="label self-end text-text-popup-hint">{t('input-max-length', { max: REQUEST_NOTE_MAX_LENGTH })}</div>
            </div>
          </div>
        </div>
        <div className="popup-footer large">
          <div className={`button min-w-[80px] ${isReady ? '' : 'disabled'}`} onClick={onSubmitButtonClick}>
            {t('send-request')}
          </div>
          <div className="button" onClick={onCancelButtonClick}>
            {t('cancel')}
          </div>
        </div>
      </>
    );
  },
);

SendSection.displayName = 'SendSection';

export default SendSection;
