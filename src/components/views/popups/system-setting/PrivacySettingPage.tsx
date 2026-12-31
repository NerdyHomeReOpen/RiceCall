import React from 'react';
import { useTranslation } from 'react-i18next';

import type * as Types from '@/types';

interface PrivacySettingPageProps {
  isVisible: boolean;
  userSettings: Types.MyUserSetting | null | undefined;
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

  return (
    <div className="setting-page" inert={!userSettings} style={isVisible ? {} : { display: 'none' }}>
      <div className="setting-title">{t('anti-spam-setting')}</div>
      <div className="setting-group gap-[5px]">
        <div className="setting-row min-h-[25px] pb-px">
          <input name="forbid-friend-applications" type="checkbox" checked={!!userSettings?.forbidFriendApplications} onChange={handleForbidFriendApplicationsChange} />
          <div>{t('forbid-friend-applications-label')}</div>
        </div>
        <div className="setting-row min-h-[25px] pb-px">
          <input name="forbid-shake-messages" type="checkbox" checked={!!userSettings?.forbidShakeMessages} onChange={handleForbidShakeMessagesChange} />
          <div>{t('forbid-shake-messages-label')}</div>
        </div>
        <div className="setting-row min-h-[25px] pb-px">
          <input name="forbid-member-invitations" type="checkbox" checked={!!userSettings?.forbidMemberInvitations} onChange={handleForbidMemberInvitationsChange} />
          <div>{t('forbid-member-invitations-label')}</div>
        </div>
        <div className="setting-row min-h-[25px] pb-px">
          <input name="forbid-stranger-messages" type="checkbox" checked={!!userSettings?.forbidStrangerMessages} onChange={handleForbidStrangerMessagesChange} />
          <div>{t('forbid-stranger-messages-label')}</div>
        </div>
      </div>
      <div className="setting-title mt-[10px]">{t('privacy-setting')}</div>
      <div className="setting-group gap-[5px]">
        <div className="setting-row min-h-[25px] pb-px">
          <input name="share-current-server" type="checkbox" checked={!!userSettings?.shareCurrentServer} onChange={handleShareCurrentServerChange} />
          <div>{t('share-current-server-label')}</div>
        </div>
        <div className="setting-row min-h-[25px] pb-px">
          <input name="share-recent-servers" type="checkbox" checked={!!userSettings?.shareRecentServers} onChange={handleShareRecentServersChange} />
          <div>{t('share-recent-servers-label')}</div>
        </div>
        <div className="setting-row min-h-[25px] pb-px">
          <input name="share-joined-servers" type="checkbox" checked={!!userSettings?.shareJoinedServers} onChange={handleShareJoinedServersChange} />
          <div>{t('share-joined-servers-label')}</div>
        </div>
        <div className="setting-row min-h-[25px] pb-px">
          <input name="share-favorite-servers" type="checkbox" checked={!!userSettings?.shareFavoriteServers} onChange={handleShareFavoriteServersChange} />
          <div>{t('share-favorite-servers-label')}</div>
        </div>
      </div>
      <div className="setting-title">{t('message-history-setting')}</div>
      <div className="setting-group">
        <div className="setting-row min-h-[25px] pb-px disabled">
          <input name="not-save-message-history" type="checkbox" checked={true} disabled readOnly />
          <div>{t('not-save-message-history-label')}</div>
        </div>
      </div>
    </div>
  );
});

PrivacySettingPage.displayName = 'PrivacySettingPage';

export default PrivacySettingPage;
