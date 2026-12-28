import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';

import AnnouncementEditor from '@/components/features/announcement-editor';

interface AnnouncementSettingPageProps {
  isVisible: boolean;
  announcement: string;
  isReadOnly: boolean;
  hasVideoField?: boolean;
  targetServerId: string;
  targetChannelId?: string;
  onAnnouncementChange: (announcement: string, isVideoLinkValid: boolean) => void;
}

const AnnouncementSettingPage: React.FC<AnnouncementSettingPageProps> = React.memo(
  ({ isVisible, announcement, isReadOnly, hasVideoField = false, targetServerId, targetChannelId, onAnnouncementChange }) => {
    const { t } = useTranslation();
    const [isPreviewVisible, setIsPreviewVisible] = useState<boolean>(false);

    const handleShowPreviewButtonClick = () => {
      setIsPreviewVisible((prev) => !prev);
    };

    return (
      <div className={`setting-page pt-[7px] pr-[13px] pl-[15px] ${hasVideoField ? 'pb-[25px]' : 'pb-[31px]'}`} style={isVisible ? {} : { display: 'none' }}>
        <div className="flex shrink-0 items-center justify-between min-h-[26px] mb-[7px]">
          <div className="setting-label shrink">{t('input-announcement')}</div>
          {!isReadOnly && (
            <div className="button min-w-[74px] h-[26px]" onClick={handleShowPreviewButtonClick}>
              {isPreviewVisible ? t('edit') : t('preview')}
            </div>
          )}
        </div>
        <div className="flex flex-1 min-h-0 mr-[4px]">
          <AnnouncementEditor
            announcement={announcement}
            showPreview={isPreviewVisible || isReadOnly}
            hasVideoField={hasVideoField}
            onChange={onAnnouncementChange}
            targetServerId={targetServerId}
            targetChannelId={targetChannelId}
          />
        </div>
      </div>
    );
  },
);

AnnouncementSettingPage.displayName = 'AnnouncementSettingPage';

export default AnnouncementSettingPage;
