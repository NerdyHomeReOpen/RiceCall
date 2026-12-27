import React from 'react';
import { useTranslation } from 'react-i18next';

import type * as Types from '@/types';

import * as ipc from '@/main/ipc';

interface UpdateSettingPageProps {
  isVisible: boolean;
  systemSettings: Types.SystemSettings;
  onSystemSettingsChange: (update: Partial<Types.SystemSettings>) => void;
}

const UpdateSettingPage: React.FC<UpdateSettingPageProps> = React.memo(({ isVisible, systemSettings, onSystemSettingsChange }) => {
  const { t } = useTranslation();

  const handleIsAutoCheckForUpdatesEnabledChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    onSystemSettingsChange({ isAutoCheckForUpdatesEnabled: e.target.checked });
  };

  const handleUpdateChannelChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    onSystemSettingsChange({ updateChannel: e.target.value });
  };

  const handleCheckForUpdatesButtonClick = () => {
    ipc.checkForUpdates();
  };

  const handleUpdateCheckIntervalChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    onSystemSettingsChange({ updateCheckInterval: Math.max(1, Math.min(600, Number(e.target.value))) * 60 * 1000 });
  };

  return (
    <div className="popup-content" style={isVisible ? {} : { display: 'none' }}>
      <div className="col">
        <div className="label-header">
          <div className="label">{t('update-setting')}</div>
        </div>
        <div className="row">
          <div className="input-box row">
            <input name="auto-check-for-updates" type="checkbox" checked={systemSettings.isAutoCheckForUpdatesEnabled} onChange={handleIsAutoCheckForUpdatesEnabledChange} />
            <div className="label">{t('auto-check-for-updates-label')}</div>
          </div>
          <div className="button" onClick={handleCheckForUpdatesButtonClick}>
            {t('check-for-updates')}
          </div>
        </div>
        <div className="row">
          <div className="input-box col">
            <div className="label">{t('update-channel-label')}</div>
            <div className="select-box w-full">
              <select value={systemSettings.updateChannel} onChange={handleUpdateChannelChange}>
                <option value="latest">{t('update-channel-latest-label')}</option>
                <option value="dev">{t('update-channel-dev-label')}</option>
              </select>
            </div>
          </div>
          <div className="input-box col">
            <div className="label">{t('update-check-interval-label')}</div>
            <div className="input-box row">
              <input name="update-check-interval" type="number" min={1} max={600} value={systemSettings.updateCheckInterval / 60 / 1000} onChange={handleUpdateCheckIntervalChange} />
              <div className="label">{t('minute')}</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
});

UpdateSettingPage.displayName = 'UpdateSettingPage';

export default UpdateSettingPage;
