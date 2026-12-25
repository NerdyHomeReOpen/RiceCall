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
        <div className="popup-content col">
          <div className="row">
            <div className="relative self-center w-[40px] h-[40px] mr-[5px] before:absolute before:-top-px before:-left-px before:z-1 before:min-w-[42px] before:min-h-[42px] before:content-[''] before:bg-[url('/channel/server_logo_border.svg')] before:bg-no-repeat before:bg-position-[0_0] before:bg-cover">
              <Image src={server.avatarUrl || DEFAULT_SERVER_AVATAR_URL} alt="server_avatar" width={40} height={40} loading="lazy" draggable="false" />
            </div>
            <div className="flex flex-1 flex-col justify-around h-full">
              <div className="link-text" onClick={onServerNameLinkClick}>
                {server.name}
              </div>
              <div className="sub-text">{`ID: ${server.specialId || server.displayId}`}</div>
            </div>
          </div>
          <div className="input-box col">
            <div className="label">{t('apply-member-note')}</div>
            <div className="hint-text">{server.applyNotice || t('none')}</div>
          </div>
          <div className="w-full my-[5px] border-b border-b-border" />
          <div className="hint-text">{t('member-application-sent')}</div>
        </div>
      </div>
      <div className="popup-footer">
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
