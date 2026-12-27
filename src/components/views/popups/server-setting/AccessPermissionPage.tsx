import React from 'react';
import { useTranslation } from 'react-i18next';

import type * as Types from '@/types';

interface AccessPermissionPageProps {
  isVisible: boolean;
  server: Types.Server;
  isReadOnly: boolean;
  onServerChange: (update: Partial<Types.Server>) => void;
}

const AccessPermissionPage: React.FC<AccessPermissionPageProps> = React.memo(({ isVisible, server, isReadOnly, onServerChange }) => {
  const { t } = useTranslation();

  const handleVisibilityPublicClick = () => {
    onServerChange({ visibility: 'public' });
  };

  const handleVisibilityPrivateClick = () => {
    onServerChange({ visibility: 'private' });
  };

  const handleVisibilityInvisibleClick = () => {
    onServerChange({ visibility: 'invisible' });
  };

  return (
    <div className="popup-content" style={isVisible ? {} : { display: 'none' }}>
      <div className="col">
        <div className="label-header">
          <div className="label">{t('access-permission')}</div>
        </div>
        <div className="col">
          <div className="input-box row">
            <input name="visibility" type="radio" value="public" checked={server.visibility === 'public'} onChange={handleVisibilityPublicClick} readOnly={isReadOnly} />
            <div className="label">{t('public-server')}</div>
          </div>
          <div>
            <div className="input-box row">
              <input name="visibility" type="radio" value="private" checked={server.visibility === 'private'} onChange={handleVisibilityPrivateClick} readOnly={isReadOnly} />
              <div className="label">{t('semi-public-server')}</div>
            </div>
            <div className="hint-text">{t('semi-public-server-description')}</div>
          </div>
          <div>
            <div className="input-box row">
              <input name="visibility" type="radio" value="invisible" checked={server.visibility === 'invisible'} onChange={handleVisibilityInvisibleClick} readOnly={isReadOnly} />
              <div className="label">{t('private-server')}</div>
            </div>
            <div className="hint-text">{t('private-server-description')}</div>
          </div>
        </div>
      </div>
    </div>
  );
});

AccessPermissionPage.displayName = 'AccessPermissionPage';

export default AccessPermissionPage;
