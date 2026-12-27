import React from 'react';
import { useTranslation } from 'react-i18next';

import * as ipc from '@/main/ipc';

import type * as Types from '@/types';

import MarkdownContent from '@/components/features/markdown-content';

type ServerAnnouncementPopupProps = Types.PopupProps<'serverAnnouncement'>;

const ServerAnnouncementPopup: React.FC<ServerAnnouncementPopupProps> = React.memo(({ id, serverAnnouncement }) => {
  const { t } = useTranslation();

  const handleCloseButtonClick = () => {
    ipc.popup.close(id);
  };

  return (
    <div data-draggable className="popup-wrapper border-2 border-popup-announcement-border">
      <div className="flex shrink-0 items-end justify-between h-[33px] px-[6px] bg-popup-announcement-bar border-b-2 border-b-popup-announcement-line [-webkit-app-region:drag]">
        <div className="flex items-center justify-center min-w-[85px] h-[27px] -mb-px px-[3px] bg-card-background border border-popup-announcement-line rounded-t-[2px]">{t('announcement')}</div>
        <div
          className="w-[16px] h-[16px] mb-[6px] cursor-pointer bg-[url('/loading_close.png')] bg-no-repeat bg-position-[-1px_-1px] hover:bg-position-[-19px_-1px] active:bg-position-[-37px_-1px] [-webkit-app-region:no-drag]"
          onClick={handleCloseButtonClick}
        />
      </div>
      <div className="flex-1 min-h-0 p-[2px] overflow-auto bg-card-background" datatype="read-only">
        <MarkdownContent markdownText={serverAnnouncement} />
      </div>
    </div>
  );
});

ServerAnnouncementPopup.displayName = 'ServerAnnouncementPopup';

export default ServerAnnouncementPopup;
