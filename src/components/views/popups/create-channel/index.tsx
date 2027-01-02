import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';

import type * as Types from '@/types';

import * as ipc from '@/main/ipc';

import { createChannel } from '@/actions';

import { CHANNEL_NAME_MAX_LENGTH } from '@/shared/limits';

import { useLoadedChannel } from '@/hooks/useLoaded';
import { usePopupSubmit } from '@/hooks/usePopupSubmit';

import { getDefaultChannel } from '@/utils/default';

type CreateChannelPopupProps = Types.PopupProps<'createChannel'>;

const CreateChannelPopup: React.FC<CreateChannelPopupProps> = React.memo(({ id, userId, serverId, channelId }) => {
  const { t } = useTranslation();
  const parent = useLoadedChannel(userId, serverId, channelId);
  const isParentKnown = !channelId || parent !== undefined;
  const submitAndClose = usePopupSubmit(id, isParentKnown);
  const [channelName, setChannelName] = useState<string>(getDefaultChannel({ type: 'channel' }).name);
  const canSubmit = isParentKnown && channelName.trim().length > 0;

  const handleChannelNameChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setChannelName(e.target.value);
  };

  const handleConfirmButtonClick = () => {
    if (!canSubmit) return;
    submitAndClose(() => createChannel(serverId, { name: channelName, categoryId: parent?.channelId || null }));
  };

  const handleCloseButtonClick = () => {
    ipc.popup.close(id);
  };

  return (
    <div className="popup-wrapper">
      <div className="popup-body">
        <div className="dialog-rows justify-start">
          <div className="label">{t('parent-channel')}</div>
          <div className="label">{isParentKnown && (parent?.name || t('none'))}</div>
          <div className="label">{t('channel-name')}</div>
          <input name="channel-name" className="field" type="text" value={channelName} maxLength={CHANNEL_NAME_MAX_LENGTH} onChange={handleChannelNameChange} />
        </div>
      </div>
      <div className="popup-footer small">
        <div className={`button ${!canSubmit ? 'disabled' : ''}`} onClick={handleConfirmButtonClick}>
          {t('confirm')}
        </div>
        <div className="button" onClick={handleCloseButtonClick}>
          {t('cancel')}
        </div>
      </div>
    </div>
  );
});

CreateChannelPopup.displayName = 'CreateChannelPopup';

export default CreateChannelPopup;
