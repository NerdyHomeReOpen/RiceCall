import React from 'react';
import { useTranslation } from 'react-i18next';

import * as ipc from '@/main/ipc';

import type * as Types from '@/types';

import { useLoadedServer } from '@/hooks/useLoaded';
import { usePopupSubmit } from '@/hooks/usePopupSubmit';

type ServerAppPopupProps = Types.PopupProps<'serverApp'>;

const ServerAppPopup: React.FC<ServerAppPopupProps> = React.memo(({ id, userId, serverId }) => {
  const { t } = useTranslation();
  const submitAndClose = usePopupSubmit(id);
  const server = useLoadedServer(userId, serverId);

  const handleShowFrameButtonClick = () => {
    submitAndClose(() => ipc.popup.submit('serverApp', 'openShowFrame'));
  };

  const handleChannelEventButtonClick = () => {
    submitAndClose(() => ipc.popup.submit('serverApp', 'openChannelEvent'));
  };

  return (
    <div className="popup-wrapper">
      <div className="popup-body flex-none items-start justify-between min-h-[80px] pt-[15px] pb-[2px]">
        <div className="server-app disabled">
          <div className="bg-[url('/channel/widget_vote.png')]" />
          <div>{t('vote')}</div>
        </div>
        <div className="server-app" onClick={handleChannelEventButtonClick}>
          <div className="bg-[url('/channel/widget_chnEvent.png')]" />
          <div>{t('channel-event')}</div>
        </div>
        <div className="server-app" onClick={handleShowFrameButtonClick}>
          <div className="bg-[url('/channel/widget_flower.png')]" />
          <div>{t('send-flower')}</div>
        </div>
        <div className="server-app disabled">
          <div className="bg-[url('/channel/widget_lottery.png')]" />
          <div>{t('scratch-card')}</div>
        </div>
        <div className={`server-app wide ${server?.isShowAvailable ? '' : 'disabled'}`}>
          <div className="bg-[url('/channel/widget_Show.png')]" />
          <div>{t('show-room')}</div>
        </div>
      </div>
      <div className="popup-footer flex-1" />
    </div>
  );
});

ServerAppPopup.displayName = 'ServerAppPopup';

export default ServerAppPopup;
