import React from 'react';
import { useTranslation } from 'react-i18next';

import type * as Types from '@/types';

interface PrivacySettingPageProps {
  isVisible: boolean;
  userSettings: Types.MyUserSetting;
  onUserSettingsChange: (update: Partial<Types.MyUserSetting>) => void;
}

const PrivacySettingPage: React.FC<PrivacySettingPageProps> = React.memo(({ isVisible, userSettings, onUserSettingsChange }) => {
  const { t } = useTranslation();

  const handleForbidFriendApplicationsChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    onUserSettingsChange({ forbidFriendApplications: e.target.checked });
  };

  const handleForbidShakeMessagesChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    onUserSettingsChange({ forbidShakeMessages: e.target.checked });
  };

  const handleForbidMemberInvitationsChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    onUserSettingsChange({ forbidMemberInvitations: e.target.checked });
  };

  const handleForbidStrangerMessagesChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    onUserSettingsChange({ forbidStrangerMessages: e.target.checked });
  };

  const handleShareCurrentServerChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    onUserSettingsChange({ shareCurrentServer: e.target.checked });
  };

  const handleShareRecentServersChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    onUserSettingsChange({ shareRecentServers: e.target.checked });
  };

  const handleShareJoinedServersChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    onUserSettingsChange({ shareJoinedServers: e.target.checked });
  };

  const handleShareFavoriteServersChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    onUserSettingsChange({ shareFavoriteServers: e.target.checked });
  };

  const handleDisableMessageHistoryChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    onUserSettingsChange({ disableMessageHistory: e.target.checked });
  };

  return (
    <div className="popup-content" style={isVisible ? {} : { display: 'none' }}>
      <div className="col">
        <div className="label-header">
          <div className="label">{t('anti-spam-setting')}</div>
        </div>
        <div className="input-box row">
          <input name="forbid-friend-applications" type="checkbox" checked={!!userSettings.forbidFriendApplications} onChange={handleForbidFriendApplicationsChange} />
          <div className="label">{t('forbid-friend-applications-label')}</div>
        </div>
        <div className="input-box row">
          <input name="forbid-shake-messages" type="checkbox" checked={!!userSettings.forbidShakeMessages} onChange={handleForbidShakeMessagesChange} />
          <div className="label">{t('forbid-shake-messages-label')}</div>
        </div>
        <div className="input-box row">
          <input name="forbid-member-invitations" type="checkbox" checked={!!userSettings.forbidMemberInvitations} onChange={handleForbidMemberInvitationsChange} />
          <div className="label">{t('forbid-member-invitations-label')}</div>
        </div>
        <div className="input-box row">
          <input name="forbid-stranger-messages" type="checkbox" checked={!!userSettings.forbidStrangerMessages} onChange={handleForbidStrangerMessagesChange} />
          <div className="label">{t('forbid-stranger-messages-label')}</div>
        </div>
        <div className="label-header">
          <div className="label">{t('privacy-setting')}</div>
        </div>
        <div className="input-box row">
          <input name="share-current-server" type="checkbox" checked={!!userSettings.shareCurrentServer} onChange={handleShareCurrentServerChange} />
          <div className="label">{t('share-current-server-label')}</div>
        </div>
        <div className="input-box row">
          <input name="share-recent-servers" type="checkbox" checked={!!userSettings.shareRecentServers} onChange={handleShareRecentServersChange} />
          <div className="label">{t('share-recent-servers-label')}</div>
        </div>
        <div className="input-box row">
          <input name="share-joined-servers" type="checkbox" checked={!!userSettings.shareJoinedServers} onChange={handleShareJoinedServersChange} />
          <div className="label">{t('share-joined-servers-label')}</div>
        </div>
        <div className="input-box row">
          <input name="share-favorite-servers" type="checkbox" checked={!!userSettings.shareFavoriteServers} onChange={handleShareFavoriteServersChange} />
          <div className="label">{t('share-favorite-servers-label')}</div>
        </div>
        <div className="label-header">
          <div className="label">{t('message-history-setting')}</div>
        </div>
        <div className="input-box row disabled">
          <input name="not-save-message-history" type="checkbox" checked={true} onChange={handleDisableMessageHistoryChange} />
          <div className="label">{t('not-save-message-history-label') + t('soon')}</div>
        </div>
      </div>
    </div>
  );
});

PrivacySettingPage.displayName = 'PrivacySettingPage';

export default PrivacySettingPage;
