import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

import type * as Types from '@/types';

import * as ipc from '@/main/ipc';

type AppUpdatePopupProps = Types.PopupProps<'appUpdate'>;

const AppUpdatePopup: React.FC<AppUpdatePopupProps> = React.memo(({ state: initialState }) => {
  const { t } = useTranslation();
  const [state, setState] = useState<Types.AppUpdateState>(initialState);

  useEffect(() => {
    setState(ipc.appUpdate.getState());
    const unsub = ipc.appUpdate.onState(setState);
    return () => unsub();
  }, []);

  const handleOpenWebsiteBtnClick = () => {
    ipc.appUpdate.openWebsite();
  };

  const handleContinueBtnClick = () => {
    ipc.appUpdate.continue();
  };

  const handleQuitBtnClick = () => {
    ipc.appUpdate.quit();
  };

  const getMessage = (): string => {
    if (state.status === 'downloading') return t('app-update-downloading', { version: state.version, percent: state.percent });
    if (state.status === 'installing') return t('app-update-installing');
    if (state.status === 'failed') return t(state.isMajor ? 'app-update-failed-major' : 'app-update-failed-minor', { version: state.version });
    return t('app-update-checking');
  };

  return (
    <div className="popup-wrapper" tabIndex={0}>
      <div className="popup-body">
        <div className="dialog-content flex-col justify-center gap-[12px]">
          <div className="dialog-message">{getMessage()}</div>
          {state.status === 'downloading' && (
            <div className="w-full h-[8px] bg-hover rounded-[4px] overflow-hidden">
              <div className="h-full bg-text-link" style={{ width: `${state.percent}%` }} />
            </div>
          )}
        </div>
      </div>
      {state.status === 'failed' && (
        <div className="popup-footer">
          <div className="button" onClick={handleOpenWebsiteBtnClick}>
            {t('app-update-open-website')}
          </div>
          {state.isMajor ? (
            <div className="button" onClick={handleQuitBtnClick}>
              {t('close')}
            </div>
          ) : (
            <div className="button" onClick={handleContinueBtnClick}>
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
