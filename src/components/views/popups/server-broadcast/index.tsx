import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';

import * as ipc from '@/main/ipc';

import type * as Types from '@/types';

import { broadcastChannel, broadcastServer } from '@/actions';

import { MAX_BROADCAST_LENGTH } from '@/constants';

import { usePopupSubmit } from '@/hooks/usePopupSubmit';

type ServerBroadcastPopupProps = Types.PopupProps<'serverBroadcast'>;

const ServerBroadcastPopup: React.FC<ServerBroadcastPopupProps> = React.memo(({ id, serverId, channelId }) => {
  const { t } = useTranslation();
  const submitAndClose = usePopupSubmit(id);
  const [sendType, setSendType] = useState<'text' | 'voice'>('text');
  const [broadcastType, setBroadcastType] = useState<'channel' | 'server'>('channel');
  const [broadcastContent, setBroadcastContent] = useState<string>('');
  const canSend = broadcastContent.trim().length > 0 && broadcastContent.length <= MAX_BROADCAST_LENGTH;

  const handleBroadcastChannelClick = () => {
    setBroadcastType('channel');
  };

  const handleBroadcastServerClick = () => {
    setBroadcastType('server');
  };

  const handleSendTextClick = () => {
    setSendType('text');
  };

  const handleSendVoiceClick = () => {
    setSendType('voice');
  };

  const handleBroadcastContentChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setBroadcastContent(e.target.value);
  };

  const handleConfirmButtonClick = () => {
    if (!canSend) return;

    submitAndClose(() => {
      if (broadcastType === 'channel') broadcastChannel(serverId, channelId, { type: 'alert', content: broadcastContent });
      else broadcastServer(serverId, { type: 'alert', content: broadcastContent });
    });
  };

  const handleCloseButtonClick = () => {
    ipc.popup.close(id);
  };

  return (
    <div className="popup-wrapper">
      <div className="popup-body">
        {/* An option of several lines takes its room from the space above it. */}
        <div className="dialog-form gap-0 pt-0 pr-[15px] pl-[35px] before:h-[25px] before:min-h-[4px] before:content-['']">
          <div className="grid grid-cols-[minmax(65px,max-content)_1fr] gap-y-[2px] items-center">
            <div className="label">{t('receive-channel')}</div>
            <div className="flex items-center min-h-[22px]">
              <input name="channelType" type="radio" checked={broadcastType === 'channel'} onChange={handleBroadcastChannelClick} />
              <div className="label pl-[5px]">{t('current-channel')}</div>
              <input name="channelType" type="radio" checked={broadcastType === 'server'} onChange={handleBroadcastServerClick} />
              <div className="label pl-[5px]">{t('all-channel')}</div>
            </div>
            <div className="label">{t('broadcast-type')}</div>
            <div className="flex items-center min-h-[30px]">
              <input name="sendType" type="radio" checked={sendType === 'text'} onChange={handleSendTextClick} />
              <div className="label pl-[5px]">{t('text-broadcast')}</div>
              <div className="disabled flex items-center">
                <input name="sendType" type="radio" checked={sendType === 'voice'} onChange={handleSendVoiceClick} />
                <div className="label pl-[5px]">{`${t('voice-broadcast')} ${t('soon')}`}</div>
              </div>
            </div>
          </div>
          <div className="label mt-[2px] py-[3px]">{t('broadcast-content')}</div>
          <textarea name="content" maxLength={MAX_BROADCAST_LENGTH} className="text-box w-[395px] h-[75px] mt-[5px]" onChange={handleBroadcastContentChange} />
          <div className="label pt-[5px] pb-[4px] text-text-popup-hint">
            {broadcastContent.length}/{MAX_BROADCAST_LENGTH}
          </div>
        </div>
      </div>
      <div className="popup-footer small">
        <div className={`button ${!canSend ? 'disabled' : ''}`} onClick={handleConfirmButtonClick}>
          {t('confirm')}
        </div>
        <div className="button" onClick={handleCloseButtonClick}>
          {t('cancel')}
        </div>
      </div>
    </div>
  );
});

ServerBroadcastPopup.displayName = 'ServerBroadcastPopup';

export default ServerBroadcastPopup;
