import React from 'react';
import { useTranslation } from 'react-i18next';

interface RequestListProps {
  count: number;
  children: React.ReactNode;
  onRejectAll: () => void;
}

const RequestList: React.FC<RequestListProps> = React.memo(({ count, children, onRejectAll }) => {
  const { t } = useTranslation();

  return (
    <div className="popup-wrapper bg-request-background" tabIndex={0}>
      <div className="flex shrink-0 items-center justify-between h-[33px] mx-[9px] pt-[3px] pr-[2px] pl-[5px] pb-[4px] text-text-color-quaternary border-b border-request-line">
        <div>
          {t('unprocessed')}({count})
        </div>
        <button type="button" className="cursor-pointer text-inherit bg-transparent border-none hover:underline" onClick={onRejectAll}>
          {t('reject-all')}
        </button>
      </div>
      <div className="flex-1 min-h-0 overflow-y-auto [scrollbar-gutter:stable]">{children}</div>
    </div>
  );
});

RequestList.displayName = 'RequestList';

export default RequestList;
