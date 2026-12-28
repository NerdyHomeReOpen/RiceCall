import React, { useEffect, useState } from 'react';
import { shallowEqual } from 'react-redux';
import { useTranslation } from 'react-i18next';

import { useAppSelector } from '@/hooks/useStore';

import MarkdownContent from '@/components/features/markdown-content';

const NotificationToaster: React.FC = React.memo(() => {
  const { t } = useTranslation();
  const notifications = useAppSelector((state) => state.notifications.data, shallowEqual);
  const [isVisible, setIsVisible] = useState(false);
  const [closedNotificationIds, setClosedNotificationIds] = useState<Set<number>>(new Set());
  const [showNotificationIndex, setShowNotificationIndex] = useState<number>(0);
  const filteredNotifications = notifications.filter((notification) => !closedNotificationIds.has(notification.notificationId));
  const shownNotification = filteredNotifications[showNotificationIndex];

  const handleCloseButtonClick = () => {
    const notificationId = shownNotification?.notificationId ?? 0;
    setClosedNotificationIds((prev) => prev.add(notificationId));
    setIsVisible(false);

    setTimeout(() => {
      if (showNotificationIndex === 0) return;
      setShowNotificationIndex((prev) => Math.max(0, prev - 1));
      setIsVisible(true);
    }, 2000);
  };

  useEffect(() => {
    if (filteredNotifications.length > 0) {
      setShowNotificationIndex(filteredNotifications.length - 1);
      setIsVisible(true);
    }
  }, [filteredNotifications]);

  return (
    <div className={`notice-window ${isVisible && shownNotification ? '' : 'away'}`}>
      <div className="flex shrink-0 items-center h-[25px] px-[5px] py-px before:shrink-0 before:w-[20px] before:h-[20px] before:content-[''] before:bg-[url('/rc_logo_small.png')] before:bg-no-repeat before:bg-center">
        <div className="flex-1 min-w-0 px-[3px] truncate">{t('system-notify')}</div>
        <div
          className="shrink-0 w-[18px] h-[18px] cursor-pointer bg-[url('/loading_close.png')] bg-position-[0_0] hover:bg-position-[-18px_0] active:bg-position-[-36px_0]"
          onClick={handleCloseButtonClick}
        />
      </div>
      <div className="flex-1 min-h-0 mt-[15px] mb-[5px] px-[15px] overflow-y-auto">
        <MarkdownContent markdownText={shownNotification?.content ?? ''} isSelectable={false} />
      </div>
    </div>
  );
});

NotificationToaster.displayName = 'NotificationToaster';

export default NotificationToaster;
