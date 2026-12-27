import React from 'react';
import { useTranslation } from 'react-i18next';

import * as ipc from '@/main/ipc';

import type * as Types from '@/types';

import { usePopupSubmit } from '@/hooks/usePopupSubmit';

type ServerAppPopupProps = Types.PopupProps<'serverApp'>;

const ServerAppPopup: React.FC<ServerAppPopupProps> = React.memo(({ id, server }) => {
  const { t } = useTranslation();
  const submitAndClose = usePopupSubmit(id);

  const handleShowFrameButtonClick = () => {
    submitAndClose(() => ipc.popup.submit('serverApp', 'openShowFrame'));
  };

  const handleChannelEventButtonClick = () => {
    submitAndClose(() => ipc.popup.submit('serverApp', 'openChannelEvent'));
  };

  return (
    <div className="popup-wrapper">
      <div className="popup-body">
        <div className="flex items-center w-full h-[80px] px-[4px] bg-[url('/dialog_body_bg.png')] bg-no-repeat bg-center bg-cover">
          <div className="flex flex-1 flex-col items-center min-w-0 cursor-pointer disabled">
            <div className="w-[44px] h-[44px] bg-position-[-44px_0] bg-[url('/channel/widget_vote.png')]" />
            <div className="mt-[4px] text-[12px] text-center">{t('vote')}</div>
          </div>
          <div className="flex flex-1 flex-col items-center min-w-0 cursor-pointer" onClick={handleChannelEventButtonClick}>
            <div className="w-[44px] h-[44px] bg-position-[-44px_0] bg-[url('/channel/widget_chnEvent.png')]" />
            <div className="mt-[4px] text-[12px] text-center">{t('channel-event')}</div>
          </div>
          <div className="flex flex-1 flex-col items-center min-w-0 cursor-pointer" onClick={handleShowFrameButtonClick}>
            <div className="w-[44px] h-[44px] bg-position-[-44px_0] bg-[url('/channel/widget_flower.png')]" />
            <div className="mt-[4px] text-[12px] text-center">{t('send-flower')}</div>
          </div>
          <div className="flex flex-1 flex-col items-center min-w-0 cursor-pointer disabled">
            <div className="w-[44px] h-[44px] bg-position-[-44px_0] bg-[url('/channel/widget_lottery.png')]" />
            <div className="mt-[4px] text-[12px] text-center">{t('scratch-card')}</div>
          </div>
          <div className={`flex flex-1 flex-col items-center min-w-0 cursor-pointer ${server.isShowAvailable ? '' : 'disabled'}`}>
            <div className="w-[44px] h-[44px] bg-position-[-44px_0] bg-[url('/channel/widget_Show.png')]" />
            <div className="mt-[4px] text-[12px] text-center">{t('show-room')}</div>
          </div>
        </div>
      </div>
      <div className="popup-footer">
        <div className="min-h-[27px]" />
      </div>
    </div>
  );
});

ServerAppPopup.displayName = 'ServerAppPopup';

export default ServerAppPopup;
