import React from 'react';
import { useTranslation } from 'react-i18next';
import Image from 'next/image';

import type * as Types from '@/types';

import { DEFAULT_USER_AVATAR_URL } from '@/constants';

import { REQUEST_NOTE_MAX_LENGTH } from '@/shared/limits';

interface SendSectionProps {
  isReady: boolean;
  receiverMember: Types.Member | null | undefined;
  invitationDescription: string;
  onInvitationDescriptionChange: (e: React.ChangeEvent<HTMLTextAreaElement>) => void;
  onSubmitButtonClick: () => void;
  onCancelButtonClick: () => void;
}

const SendSection: React.FC<SendSectionProps> = React.memo(({ isReady, receiverMember, invitationDescription, onInvitationDescriptionChange, onSubmitButtonClick, onCancelButtonClick }) => {
  const { t } = useTranslation();

  return (
    <>
      <div className="popup-body" inert={!isReady}>
        <div className="dialog-form pr-[15px] pl-[30px]">
          <div className="label py-[3px]">{t('invite-member-label')}</div>
          <div className="flex min-h-[45px]">
            <div className="dialog-avatar">
              {receiverMember && <Image src={receiverMember.avatarUrl || DEFAULT_USER_AVATAR_URL} alt="receiver_avatar" width={40} height={40} loading="lazy" draggable="false" />}
            </div>
            <div className="flex flex-1 flex-col min-w-0 -mb-[4px] pl-[10px]">
              <div className="label link-text py-[4px] text-text-popup-name">{receiverMember ? `${receiverMember.name} (${receiverMember.displayId})` : '\u00a0'}</div>
              <div className="label pt-[5px] pb-[4px] text-text-color-quaternary">
                {t('contribution')}: {receiverMember?.properties.contribution}
              </div>
            </div>
          </div>
          <div className="h-px bg-popup-line-member" />
          <div className="flex flex-col">
            <div className="label py-[4px]">{t('member-invitation-description')}</div>
            <textarea className="field w-[393px] h-[55px]" maxLength={REQUEST_NOTE_MAX_LENGTH} value={invitationDescription} onChange={onInvitationDescriptionChange} />
          </div>
        </div>
      </div>
      <div className="popup-footer small gap-[22px] pr-[22px] pb-0">
        <div className={`button ${isReady ? '' : 'disabled'}`} onClick={onSubmitButtonClick}>
          {t('send-invitation')}
        </div>
        <div className="button" onClick={onCancelButtonClick}>
          {t('cancel')}
        </div>
      </div>
    </>
  );
});

SendSection.displayName = 'SendSection';

export default SendSection;
