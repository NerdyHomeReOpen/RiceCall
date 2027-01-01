import React from 'react';
import { useTranslation } from 'react-i18next';
import Image from 'next/image';

import type * as Types from '@/types';

import { DEFAULT_SERVER_AVATAR_URL } from '@/constants';

import { REQUEST_NOTE_MAX_LENGTH } from '@/shared/limits';

interface SendSectionProps {
  isReady: boolean;
  server: Types.Server | null | undefined;
  applicationDescription: string;
  onServerNameLinkClick: () => void;
  onApplicationDescriptionChange: (e: React.ChangeEvent<HTMLTextAreaElement>) => void;
  onSubmitButtonClick: () => void;
  onCancelButtonClick: () => void;
}

const SendSection: React.FC<SendSectionProps> = React.memo(
  ({ isReady, server, applicationDescription, onServerNameLinkClick, onApplicationDescriptionChange, onSubmitButtonClick, onCancelButtonClick }) => {
    const { t } = useTranslation();

    return (
      <>
        <div className="popup-body" inert={!isReady}>
          <div className="dialog-form pr-[15px] pl-[30px]">
            <div className="flex min-h-[45px]">
              <div className="dialog-avatar">{server && <Image src={server.avatarUrl || DEFAULT_SERVER_AVATAR_URL} alt="server_avatar" width={40} height={40} loading="lazy" draggable="false" />}</div>
              <div className="flex flex-1 flex-col min-w-0 -mb-[4px] pl-[10px]">
                <div className="label link-text py-[4px] text-text-popup-name" onClick={onServerNameLinkClick}>
                  {server?.name ?? '\u00a0'}
                </div>
                <div className="label pt-[5px] pb-[4px] text-text-color-quaternary">{`ID: ${server?.specialId || server?.displayId || ''}`}</div>
              </div>
            </div>
            <div className="flex flex-col">
              <div className="label py-px">{t('apply-member-note')}</div>
              <div className="label py-px text-text-popup-hint">{server ? server.applyNotice || t('none') : '\u00a0'}</div>
            </div>
            <div className="h-px bg-popup-line-member" />
            <div className="flex flex-col">
              <div className="label py-[4px]">{t('member-application-description')}</div>
              <textarea className="field w-[393px] h-[55px]" maxLength={REQUEST_NOTE_MAX_LENGTH} value={applicationDescription} onChange={onApplicationDescriptionChange} />
            </div>
          </div>
        </div>
        <div className="popup-footer small gap-[22px] pr-[22px] pb-0">
          <div className={`button ${isReady ? '' : 'disabled'}`} onClick={onSubmitButtonClick}>
            {t('send-application')}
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
