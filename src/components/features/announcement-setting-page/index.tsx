import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';

import AnnouncementEditor from '@/components/features/announcement-editor';

interface AnnouncementSettingPageProps {
  isVisible: boolean;
  announcement: string;
  isReadOnly: boolean;
  targetServerId: string;
  targetChannelId?: string;
  onAnnouncementChange: (announcement: string) => void;
}

const AnnouncementSettingPage: React.FC<AnnouncementSettingPageProps> = React.memo(({ isVisible, announcement, isReadOnly, targetServerId, targetChannelId, onAnnouncementChange }) => {
  const { t } = useTranslation();
  const [isPreviewVisible, setIsPreviewVisible] = useState<boolean>(false);

  const handleShowPreviewButtonClick = () => {
    setIsPreviewVisible((prev) => !prev);
  };

  return (
    <div className="popup-content" style={isVisible ? {} : { display: 'none' }}>
      <div className="col flex-1 min-h-0">
        <div className="input-box row justify-between">
          <div className="label">{t('input-announcement')}</div>
          {!isReadOnly && (
            <div className="button" onClick={handleShowPreviewButtonClick}>
              {isPreviewVisible ? t('edit') : t('preview')}
            </div>
          )}
        </div>
        <AnnouncementEditor
          announcement={announcement}
          showPreview={isPreviewVisible || isReadOnly}
          onChange={onAnnouncementChange}
          targetServerId={targetServerId}
          targetChannelId={targetChannelId}
        />
      </div>
    </div>
  );
});

AnnouncementSettingPage.displayName = 'AnnouncementSettingPage';

export default AnnouncementSettingPage;
