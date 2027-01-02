import React from 'react';
import { useTranslation } from 'react-i18next';

import type * as Types from '@/types';

import { CHANNEL_PASSWORD_MAX_LENGTH } from '@/shared/limits';

interface AccessPermissionPageProps {
  isVisible: boolean;
  channel: Types.MyChannel | null;
  isLobby: boolean;
  isReceptionLobby: boolean;
  isReadOnly: boolean;
  onChannelChange: (update: Partial<Types.MyChannel>) => void;
}

const AccessPermissionPage: React.FC<AccessPermissionPageProps> = React.memo(({ isVisible, channel, isLobby, isReceptionLobby, isReadOnly, onChannelChange }) => {
  const { t } = useTranslation();

  const handleVisibilityChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    onChannelChange({ visibility: e.target.value as Types.Channel['visibility'] });
  };

  const handlePasswordChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    onChannelChange({ password: e.target.value });
  };

  return (
    <div className="setting-page pt-[10px] pr-[13px] pl-[15px]" inert={!channel} style={isVisible ? {} : { display: 'none' }}>
      <div className="setting-title">{t('access-permission')}</div>
      <div className="setting-group pt-[15px]">
        <div className={`setting-row min-h-[30px] ${isLobby ? 'disabled' : ''}`}>
          <input name="visibility" type="radio" value="public" checked={channel?.visibility === 'public'} onChange={handleVisibilityChange} readOnly={isReadOnly} />
          <div>{t('anyone-can-access-label')}</div>
        </div>
        <div className={`setting-row min-h-[30px] ${isLobby || isReceptionLobby ? 'disabled' : ''}`}>
          <input name="visibility" type="radio" value="private" checked={channel?.visibility === 'private'} onChange={handleVisibilityChange} readOnly={isReadOnly} />
          <div>{t('require-password-label')}</div>
        </div>
        {/* The place of the password stays empty until it is asked for, so the rows below do not move. */}
        <div className="shrink-0 h-[25px] pl-[25px]">
          {channel?.visibility === 'private' && !isReadOnly && (
            <input
              name="channel-password"
              type="text"
              className="field w-[300px] max-w-full h-[23px]"
              value={channel?.password ?? ''}
              maxLength={CHANNEL_PASSWORD_MAX_LENGTH}
              placeholder={t('require-password-placeholder')}
              onChange={handlePasswordChange}
              readOnly={isReadOnly}
            />
          )}
        </div>
        <div className={`setting-row min-h-[30px] ${isLobby ? 'disabled' : ''}`}>
          <input name="visibility" type="radio" value="member" checked={channel?.visibility === 'member'} onChange={handleVisibilityChange} readOnly={isReadOnly} />
          <div>{t('forbid-guest-access-label')}</div>
        </div>
        <div className={`setting-row min-h-[30px] ${isLobby || isReceptionLobby ? 'disabled' : ''}`}>
          <input name="visibility" type="radio" value="readonly" checked={channel?.visibility === 'readonly'} onChange={handleVisibilityChange} readOnly={isReadOnly} />
          <div>{t('message-only-label')}</div>
        </div>
      </div>
    </div>
  );
});

AccessPermissionPage.displayName = 'AccessPermissionPage';

export default AccessPermissionPage;
