import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';

import * as ipc from '@/main/ipc';

import type * as Types from '@/types';

import { editChannel } from '@/actions';

import { CHANNEL_NAME_MAX_LENGTH } from '@/shared/limits';

import { useLoadedChannel } from '@/hooks/useLoaded';
import { usePopupSubmit } from '@/hooks/usePopupSubmit';

type EditChannelNamePopupProps = Types.PopupProps<'editChannelName'>;

const EditChannelNamePopup: React.FC<EditChannelNamePopupProps> = React.memo(({ id, userId, serverId, channelId }) => {
  const { t } = useTranslation();
  const channel = useLoadedChannel(userId, serverId, channelId);
  const submitAndClose = usePopupSubmit(id, !!channel);
  const [typedName, setTypedName] = useState<string | null>(null);
  const channelName = typedName ?? channel?.name ?? '';
  const canSubmit = !!channel && channelName.trim().length > 0;

  const handleChannelNameChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setTypedName(e.target.value);
  };

  const handleConfirmButtonClick = () => {
    if (!canSubmit) return;
    submitAndClose(() => editChannel(serverId, channelId, { name: channelName }));
  };

  const handleCloseButtonClick = () => {
    ipc.popup.close(id);
  };

  return (
    <div className="popup-wrapper">
      <div className="popup-body" inert={!channel}>
        <div className="dialog-rows gap-x-[5px]">
          <div className="label">{t('channel-name-label')}</div>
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

EditChannelNamePopup.displayName = 'EditChannelNamePopup';

export default EditChannelNamePopup;
