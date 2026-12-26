import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

import type * as Types from '@/types';

import * as ipc from '@/main/ipc';

import MarkdownContent from '@/components/features/markdown-content';

import { Env } from '@/utils/env';

type AppUpdatePopupProps = Types.PopupProps<'appUpdate'>;

const AppUpdatePopup: React.FC<AppUpdatePopupProps> = React.memo(({ state: initialState }) => {
  const { t } = useTranslation();
  const [state, setState] = useState<Types.AppUpdateState>(initialState);

  useEffect(() => {
    setState(ipc.appUpdate.getState());
    const unsubscribe = ipc.appUpdate.onState(setState);
    return () => unsubscribe();
  }, []);

  const handleOpenWebsiteButtonClick = () => {
    ipc.appUpdate.openWebsite();
  };

  const handleContinueButtonClick = () => {
    ipc.appUpdate.continue();
  };

  const handleQuitButtonClick = () => {
    ipc.appUpdate.quit();
  };

  const getMessage = (): string => {
    if (state.status === 'downloading') return t('app-update-downloading', { version: state.version, percent: state.percent });
    if (state.status === 'installing') return t('app-update-installing');
    return t('app-update-checking');
  };

  return (
    <div className="popup-wrapper" tabIndex={0}>
      <div className="popup-body">
        {state.status === 'failed' ? (
          <div className="dialog-content max-h-full overflow-y-auto">
            <div className="dialog-icon warning" />
            <div className="dialog-message">
              <MarkdownContent markdownText={t(state.isMajor ? 'app-update-failed-major' : 'app-update-failed-minor', { version: state.version, url: Env.get().WEBSITE_PUBLIC_URL })} />
            </div>
          </div>
        ) : (
          <div className="dialog-content flex-col justify-center gap-[12px]">
            <div className="dialog-message">{getMessage()}</div>
            {state.status === 'downloading' && (
              <div className="w-full h-[8px] bg-hover rounded-[4px] overflow-hidden">
                <div className="h-full bg-text-link" style={{ width: `${state.percent}%` }} />
              </div>
            )}
          </div>
        )}
      </div>
      {state.status === 'failed' && (
        <div className="popup-footer">
          <div className="button" onClick={handleOpenWebsiteButtonClick}>
            {t('app-update-open-website')}
          </div>
          {state.isMajor ? (
            <div className="button" onClick={handleQuitButtonClick}>
              {t('close')}
            </div>
          ) : (
            <div className="button" onClick={handleContinueButtonClick}>
              {t('app-update-continue')}
            </div>
          )}
        </div>
      )}
    </div>
  );
});

AppUpdatePopup.displayName = 'AppUpdatePopup';

export default AppUpdatePopup;
