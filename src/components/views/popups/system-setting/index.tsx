import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';

import type * as Types from '@/types';

import * as ipc from '@/main/ipc';

import { usePopupSubmit } from '@/hooks/usePopupSubmit';

import { objectDiff } from '@/utils';

import AudioSettingPage from './AudioSettingPage';
import BasicSettingPage from './BasicSettingPage';
import HotKeySettingPage from './HotKeySettingPage';
import PrivacySettingPage from './PrivacySettingPage';
import SoundSettingPage from './SoundSettingPage';
import UpdateSettingPage from './UpdateSettingPage';
import VoiceSettingPage from './VoiceSettingPage';

type SystemSettingPopupProps = Types.PopupProps<'systemSetting'>;

const SystemSettingPopup: React.FC<SystemSettingPopupProps> = React.memo(({ id, userSettings: userSettingsData, systemSettings: systemSettingsData }) => {
  const { t } = useTranslation();
  const submitAndClose = usePopupSubmit(id);
  const [systemSettings, setSystemSettings] = useState<Types.SystemSettings>(systemSettingsData);
  const [userSettings, setUserSettings] = useState<Types.MyUserSetting>(userSettingsData);
  const [activeTabIndex, setActiveTabIndex] = useState<number>(0);

  const handleSystemSettingsChange = (update: Partial<Types.SystemSettings>) => {
    setSystemSettings((prev) => ({ ...prev, ...update }));
  };

  const handleUserSettingsChange = (update: Partial<Types.MyUserSetting>) => {
    setUserSettings((prev) => ({ ...prev, ...update }));
  };

  const handleConfirmButtonClick = () => {
    submitAndClose(() => {
      ipc.systemSettings.set(objectDiff(systemSettings, systemSettingsData));
      ipc.socket.send('editUserSetting', { update: objectDiff(userSettings, userSettingsData) });
    });
  };

  const handleCloseButtonClick = () => {
    ipc.popup.close(id);
  };

  return (
    <div className="popup-wrapper">
      <div className="popup-body">
        <div className="popup-sidebar">
          <div className="popup-sidebar-tabs">
            {[t('basic-setting'), t('audio-setting'), t('voice-setting'), t('privacy-setting'), t('hot-key-setting'), t('sound-effect-setting'), t('update-setting')].map((title, index) => (
              <div className={`popup-sidebar-tab ${activeTabIndex === index ? 'active' : ''}`} onClick={() => setActiveTabIndex(index)} key={index}>
                {title}
              </div>
            ))}
          </div>
        </div>
        <BasicSettingPage isVisible={activeTabIndex === 0} systemSettings={systemSettings} onSystemSettingsChange={handleSystemSettingsChange} />
        <AudioSettingPage isVisible={activeTabIndex === 1} systemSettings={systemSettings} onSystemSettingsChange={handleSystemSettingsChange} />
        <VoiceSettingPage isVisible={activeTabIndex === 2} systemSettings={systemSettings} onSystemSettingsChange={handleSystemSettingsChange} />
        <PrivacySettingPage isVisible={activeTabIndex === 3} userSettings={userSettings} onUserSettingsChange={handleUserSettingsChange} />
        <HotKeySettingPage isVisible={activeTabIndex === 4} systemSettings={systemSettings} onSystemSettingsChange={handleSystemSettingsChange} />
        <SoundSettingPage isVisible={activeTabIndex === 5} systemSettings={systemSettings} onSystemSettingsChange={handleSystemSettingsChange} />
        <UpdateSettingPage isVisible={activeTabIndex === 6} systemSettings={systemSettings} onSystemSettingsChange={handleSystemSettingsChange} />
      </div>
      <div className="popup-footer">
        <div className="button" onClick={handleConfirmButtonClick}>
          {t('confirm')}
        </div>
        <div className="button" onClick={handleCloseButtonClick}>
          {t('cancel')}
        </div>
      </div>
    </div>
  );
});

SystemSettingPopup.displayName = 'SystemSettingPopup';

export default SystemSettingPopup;
