import React, { useEffect, useState } from 'react';
import { shallowEqual } from 'react-redux';
import { useTranslation } from 'react-i18next';

import type * as Types from '@/types';

import { useAppSelector } from '@/hooks/useStore';

import MarkdownContent from '@/components/features/markdown-content';

const NEXT_NOTIFICATION_DELAY_MS = 2000;

const NotificationToaster: React.FC = React.memo(() => {
  const { t } = useTranslation();
  const notifications = useAppSelector((state) => state.notifications.data, shallowEqual);
  const [closedNotificationIds, setClosedNotificationIds] = useState<Types.Notification['notificationId'][]>([]);

  // The one that was just closed. It keeps its text while it goes, and the next one waits.
  const [leavingNotification, setLeavingNotification] = useState<Types.Notification | null>(null);

  const nextNotification = notifications.filter((notification) => !closedNotificationIds.includes(notification.notificationId)).at(-1);
  const shownNotification = leavingNotification ?? nextNotification;
  const isVisible = !leavingNotification && !!nextNotification;

  const handleCloseButtonClick = () => {
    if (!isVisible) return;
    setClosedNotificationIds((prev) => [...prev, nextNotification.notificationId]);
    setLeavingNotification(nextNotification);
  };

  useEffect(() => {
    if (!leavingNotification) return;
    const timer = setTimeout(() => setLeavingNotification(null), NEXT_NOTIFICATION_DELAY_MS);
    return () => clearTimeout(timer);
  }, [leavingNotification]);

  return (
    <div className={`notice-window ${isVisible ? '' : 'away'}`}>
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
