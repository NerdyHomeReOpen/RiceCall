import React from 'react';
import { useTranslation } from 'react-i18next';

import type * as Types from '@/types';

interface AccessPermissionPageProps {
  isVisible: boolean;
  channel: Types.MyChannel;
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
    <div className="popup-content" style={isVisible ? {} : { display: 'none' }}>
      <div className="col">
        <div className="label-header">
          <div className="label">{t('access-permission')}</div>
        </div>
        <div className="col">
          <div className={`input-box row ${isLobby ? 'disabled' : ''}`}>
            <input type="radio" name="visibility" value="public" checked={channel.visibility === 'public'} onChange={handleVisibilityChange} readOnly={isReadOnly} />
            <div className="label">{t('anyone-can-access-label')}</div>
          </div>
          <div className={`input-box row ${isLobby ? 'disabled' : ''}`}>
            <input type="radio" name="visibility" value="member" checked={channel.visibility === 'member'} onChange={handleVisibilityChange} readOnly={isReadOnly} />
            <div className="label">{t('forbid-guest-access-label')}</div>
          </div>
          <div className={`input-box row ${isLobby || isReceptionLobby ? 'disabled' : ''}`}>
            <input type="radio" name="visibility" value="readonly" checked={channel.visibility === 'readonly'} onChange={handleVisibilityChange} readOnly={isReadOnly} />
            <div className="label">{t('message-only-label')}</div>
          </div>
          <div className={`input-box row ${isLobby || isReceptionLobby ? 'disabled' : ''}`}>
            <input type="radio" name="visibility" value="private" checked={channel.visibility === 'private'} onChange={handleVisibilityChange} readOnly={isReadOnly} />
            <div className="label">{t('require-password-label')}</div>
          </div>
          {channel.visibility === 'private' && !isReadOnly && (
            <div className="input-box">
              <input
                name="channel-password"
                type="text"
                value={channel.password ?? ''}
                maxLength={4}
                placeholder={t('require-password-placeholder')}
                onChange={handlePasswordChange}
                readOnly={isReadOnly}
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
});

AccessPermissionPage.displayName = 'AccessPermissionPage';

export default AccessPermissionPage;
