import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';

import type * as Types from '@/types';

import * as ipc from '@/main/ipc';

import { usePopupSubmit } from '@/hooks/usePopupSubmit';

import { objectDiff } from '@/utils';

import AudioSettingPage from './AudioSettingPage';
import BasicSettingPage from './BasicSettingPage';
import FileSettingPage from './FileSettingPage';
import HotKeySettingPage from './HotKeySettingPage';
import PrivacySettingPage from './PrivacySettingPage';
import SoundSettingPage from './SoundSettingPage';
import UpdateSettingPage from './UpdateSettingPage';
import VoiceSettingPage from './VoiceSettingPage';

type SystemSettingPopupProps = Types.PopupProps<'systemSetting'>;

// A tab without a page belongs to a feature that does not exist yet.
const TABS: { title: string; page?: Types.SystemSettingPage }[] = [
  { title: 'basic-setting', page: 'basic' },
  { title: 'audio-setting', page: 'audio' },
  { title: 'voice-setting', page: 'voice' },
  { title: 'privacy-setting', page: 'privacy' },
  { title: 'hot-key-setting', page: 'hot-key' },
  { title: 'file-management', page: 'file' },
  { title: 'sound-effect-setting', page: 'sound' },
  { title: 'game-overlay' },
  { title: 'discord-connection' },
  { title: 'update-setting', page: 'update' },
];

const SystemSettingPopup: React.FC<SystemSettingPopupProps> = React.memo(({ id, userSettings: userSettingsData, systemSettings: systemSettingsData, page: firstPage = 'basic' }) => {
  const { t } = useTranslation();
  const submitAndClose = usePopupSubmit(id);
  const [savedSystemSettings, setSavedSystemSettings] = useState<Types.SystemSettings>(systemSettingsData);
  const [systemSettings, setSystemSettings] = useState<Types.SystemSettings>(systemSettingsData);
  const [userSettings, setUserSettings] = useState<Types.MyUserSetting>(userSettingsData);
  const [activePage, setActivePage] = useState<Types.SystemSettingPage>(firstPage);

  const handleSystemSettingsChange = (update: Partial<Types.SystemSettings>) => {
    setSystemSettings((prev) => ({ ...prev, ...update }));
  };

  const handleUserSettingsChange = (update: Partial<Types.MyUserSetting>) => {
    setUserSettings((prev) => ({ ...prev, ...update }));
  };

  // The version that a check finds is downloaded at once, so the source it asks has to be the one that is saved.
  const handleCheckForUpdates = () => {
    const { updateChannel } = systemSettings;
    ipc.systemSettings.updateChannel.set(updateChannel);
    setSavedSystemSettings((prev) => ({ ...prev, updateChannel }));
    ipc.checkForUpdates();
  };

  const handleConfirmButtonClick = () => {
    submitAndClose(() => {
      ipc.systemSettings.set(objectDiff(systemSettings, savedSystemSettings));
      ipc.socket.send('editUserSetting', { update: objectDiff(userSettings, userSettingsData) });
    });
  };

  const handleCloseButtonClick = () => {
    ipc.popup.close(id);
  };

  return (
    <div className="popup-wrapper">
      <div className="popup-body">
        <div className="setting-tabs">
          {TABS.map(({ title, page }) =>
            page ? (
              <div key={title} className={`setting-tab ${activePage === page ? 'selected' : ''}`} onClick={() => setActivePage(page)}>
                {t(title)}
              </div>
            ) : (
              <div key={title} className="setting-tab disabled">
                {t(title)}
              </div>
            ),
          )}
        </div>
        <BasicSettingPage isVisible={activePage === 'basic'} systemSettings={systemSettings} onSystemSettingsChange={handleSystemSettingsChange} />
        <AudioSettingPage isVisible={activePage === 'audio'} systemSettings={systemSettings} onSystemSettingsChange={handleSystemSettingsChange} />
        <VoiceSettingPage isVisible={activePage === 'voice'} systemSettings={systemSettings} onSystemSettingsChange={handleSystemSettingsChange} />
        <PrivacySettingPage isVisible={activePage === 'privacy'} userSettings={userSettings} onUserSettingsChange={handleUserSettingsChange} />
        <HotKeySettingPage isVisible={activePage === 'hot-key'} systemSettings={systemSettings} onSystemSettingsChange={handleSystemSettingsChange} />
        <FileSettingPage isVisible={activePage === 'file'} systemSettings={systemSettings} onSystemSettingsChange={handleSystemSettingsChange} />
        <SoundSettingPage isVisible={activePage === 'sound'} systemSettings={systemSettings} onSystemSettingsChange={handleSystemSettingsChange} />
        <UpdateSettingPage isVisible={activePage === 'update'} systemSettings={systemSettings} onSystemSettingsChange={handleSystemSettingsChange} onCheckForUpdates={handleCheckForUpdates} />
      </div>
      <div className="popup-footer setting">
        <div className="button" onClick={handleConfirmButtonClick}>
          {t('save')}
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
