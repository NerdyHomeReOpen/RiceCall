import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';

import type * as Types from '@/types';

import * as ipc from '@/main/ipc';

import { useLoaded } from '@/hooks/useLoaded';
import { usePopupSubmit } from '@/hooks/usePopupSubmit';
import { useAppSelector } from '@/hooks/useStore';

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
const TABS = [
  { title: 'basic-setting', page: 'basic' },
  { title: 'audio-setting', page: 'audio' },
  { title: 'voice-setting', page: 'voice' },
  { title: 'privacy-setting', page: 'privacy' },
  { title: 'hot-key-setting', page: 'hot-key' },
  { title: 'file-management', page: 'file' },
  { title: 'sound-effect-setting', page: 'sound' },
  { title: 'game-overlay', page: null },
  { title: 'discord-connection', page: null },
  { title: 'update-setting', page: 'update' },
] as const satisfies readonly { title: string; page: Types.SystemSettingPage | null }[];

const SystemSettingPopup: React.FC<SystemSettingPopupProps> = React.memo(({ id, page: firstPage = 'basic' }) => {
  const { t } = useTranslation();
  const submitAndClose = usePopupSubmit(id);
  const userId = useAppSelector((state) => state.user.data.userId);
  const [savedSystemSettings, setSavedSystemSettings] = useState<Types.SystemSettings>(() => ipc.systemSettings.get());
  const [systemSettings, setSystemSettings] = useState<Types.SystemSettings>(() => ipc.systemSettings.get());
  const savedUserSettings = useLoaded(ipc.api.fetchUserSetting, { userId });
  const [userSettingChanges, setUserSettingChanges] = useState<Partial<Types.MyUserSetting>>({});
  const userSettings = savedUserSettings && { ...savedUserSettings, ...userSettingChanges };
  const [activePage, setActivePage] = useState<Types.SystemSettingPage>(firstPage);

  const handleSystemSettingsChange = (update: Partial<Types.SystemSettings>) => {
    setSystemSettings((prev) => ({ ...prev, ...update }));
  };

  const handleUserSettingsChange = (update: Partial<Types.MyUserSetting>) => {
    setUserSettingChanges((prev) => ({ ...prev, ...update }));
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
      return userSettings ? ipc.socket.send('editUserSetting', { update: objectDiff(userSettings, savedUserSettings) }) : undefined;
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
