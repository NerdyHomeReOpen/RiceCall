import React from 'react';
import { useTranslation } from 'react-i18next';

import type * as Types from '@/types';

import * as ipc from '@/main/ipc';

import MarkdownContent from '@/components/features/markdown-content';

type RTCDisconnectPopupProps = Types.PopupProps<'rtcDisconnect'>;

const RTCDisconnectPopup: React.FC<RTCDisconnectPopupProps> = React.memo(({ id, count = 1 }) => {
  const { t } = useTranslation();

  const handleClose = () => {
    ipc.popup.close(id);
  };

  return (
    <div className="popup-wrapper" tabIndex={0}>
      <div className="popup-body">
        <div className="dialog-content max-h-full overflow-y-auto">
          <div className="dialog-icon info" />
          <div className="dialog-message">
            <MarkdownContent markdownText={t('rtc-disconnect-message', { '0': count })} />
          </div>
        </div>
      </div>
      <div className="popup-footer">
        <div className="button" onClick={handleClose}>
          {t('confirm')}
        </div>
      </div>
    </div>
  );
});

RTCDisconnectPopup.displayName = 'RTCDisconnectPopup';

export default RTCDisconnectPopup;
