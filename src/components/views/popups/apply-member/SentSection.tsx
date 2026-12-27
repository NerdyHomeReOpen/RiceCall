import React from 'react';
import { useTranslation } from 'react-i18next';
import Image from 'next/image';

import type * as Types from '@/types';

import { DEFAULT_SERVER_AVATAR_URL } from '@/constants';

interface SentSectionProps {
  server: Types.Server;
  onServerNameLinkClick: () => void;
  onModifyButtonClick: () => void;
  onConfirmButtonClick: () => void;
}

const SentSection: React.FC<SentSectionProps> = React.memo(({ server, onServerNameLinkClick, onModifyButtonClick, onConfirmButtonClick }) => {
  const { t } = useTranslation();

  return (
    <>
      <div className="popup-body">
        <div className="dialog-form pr-[15px] pl-[30px]">
          <div className="flex min-h-[45px]">
            <div className="dialog-avatar">
              <Image src={server.avatarUrl || DEFAULT_SERVER_AVATAR_URL} alt="server_avatar" width={40} height={40} loading="lazy" draggable="false" />
            </div>
            <div className="flex flex-1 flex-col min-w-0 -mb-[4px] pl-[10px]">
              <div className="label link-text relative top-[2px] py-[4px] text-text-popup-name" onClick={onServerNameLinkClick}>
                {server.name}
              </div>
              <div className="label pt-[5px] pb-[4px] text-text-color-quaternary">{`ID: ${server.specialId || server.displayId}`}</div>
            </div>
          </div>
          <div className="flex flex-col">
            <div className="label py-px">{t('apply-member-note')}</div>
            <div className="label relative top-[3px] py-px text-text-popup-hint">{server.applyNotice || t('none')}</div>
          </div>
          <div className="h-px bg-popup-line-member" />
          <div className="flex gap-[4px] mt-[20px]">
            <div className="dialog-icon success" />
            <div className="label shrink self-start min-w-0 py-[7px]">{t('member-application-sent')}</div>
          </div>
        </div>
      </div>
      <div className="popup-footer small gap-[22px] pr-[22px] pb-0">
        <div className="button" onClick={onModifyButtonClick}>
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
