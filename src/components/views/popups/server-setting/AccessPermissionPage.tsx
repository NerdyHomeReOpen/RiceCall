import React from 'react';
import { useTranslation } from 'react-i18next';

import type * as Types from '@/types';

interface AccessPermissionPageProps {
  isVisible: boolean;
  server: Types.Server | null | undefined;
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
    <div className="setting-page pt-[10px] pr-[13px] pl-[15px]" inert={!server} style={isVisible ? {} : { display: 'none' }}>
      <div className="setting-title">{t('access-permission')}</div>
      <div className="setting-group pt-[33px]">
        <div className="setting-row">
          <input name="visibility" type="radio" value="public" checked={server?.visibility === 'public'} onChange={handleVisibilityPublicClick} readOnly={isReadOnly} />
          <div>{t('public-server')}</div>
        </div>
        <div className="setting-row mt-[32px]">
          <input name="visibility" type="radio" value="private" checked={server?.visibility === 'private'} onChange={handleVisibilityPrivateClick} readOnly={isReadOnly} />
          <div>{t('semi-public-server')}</div>
        </div>
        <div className="setting-label ml-[20px] text-text-popup-hint">{t('semi-public-server-description')}</div>
        <div className="setting-row mt-[10px]">
          <input name="visibility" type="radio" value="invisible" checked={server?.visibility === 'invisible'} onChange={handleVisibilityInvisibleClick} readOnly={isReadOnly} />
          <div>{t('private-server')}</div>
        </div>
        <div className="setting-label ml-[20px] text-text-popup-hint">{t('private-server-description')}</div>
      </div>
    </div>
  );
});

AccessPermissionPage.displayName = 'AccessPermissionPage';

export default AccessPermissionPage;
