import React, { useEffect } from 'react';
import { useTranslation } from 'react-i18next';

import type * as Types from '@/types';

import * as ipc from '@/main/ipc';

import { usePopupSubmit } from '@/hooks/usePopupSubmit';

import MarkdownContent from '@/components/features/markdown-content';

import Logger from '@/utils/logger';
import { fromTags } from '@/utils/tag-converter';

enum DialogIcon {
  ALERT = 'alert',
  ALERT2 = 'alert2',
  ERROR = 'error',
  WARNING = 'warning',
  INFO = 'info',
  SUCCESS = 'success',
}

type DialogPopupProps = Types.PopupProps<'dialogInfo'> & { iconType: keyof typeof DialogIcon };

const DialogPopup: React.FC<DialogPopupProps> = React.memo(({ id, iconType, text, message, parameter, error }) => {
  const { t } = useTranslation();
  const submitAndClose = usePopupSubmit(id);
  const formattedMessageContents = fromTags(text ?? t(message ?? error?.message ?? '', parameter));

  // crypto.randomUUID only exists in secure contexts; getRandomValues also works on plain http.
  const errorId = error ? Array.from(crypto.getRandomValues(new Uint8Array(4)), (byte) => byte.toString(16).padStart(2, '0')).join('') : undefined;

  const handleSubmitButtonClick = () => {
    submitAndClose(() => ipc.popup.submit(id));
  };

  const handleCloseButtonClick = () => {
    ipc.popup.close(id);
  };

  useEffect(() => {
    if (errorId && error) {
      new Logger('ERROR').error(`Error(${errorId}) shown: ${error.message}`);
    }
  }, [errorId, error]);

  return (
    <div className="popup-wrapper" tabIndex={0}>
      <div className="popup-body">
        <div className="dialog-content max-h-full overflow-y-auto">
          <div className={`dialog-icon ${DialogIcon[iconType]}`} />
          <div className="dialog-message">
            <MarkdownContent markdownText={`${error ? `(${errorId}) ` : ''}${formattedMessageContents}`} />
          </div>
        </div>
      </div>
      <div className="popup-footer">
        <div className="button" onClick={handleSubmitButtonClick}>
          {t('confirm')}
        </div>
        <div className="button" onClick={handleCloseButtonClick}>
          {t('cancel')}
        </div>
      </div>
    </div>
  );
});

DialogPopup.displayName = 'DialogPopup';

export default DialogPopup;
