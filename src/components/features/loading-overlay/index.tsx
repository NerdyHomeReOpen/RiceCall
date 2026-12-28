import React from 'react';
import { useTranslation } from 'react-i18next';

interface LoadingOverlayProps {
  loadingServerId: string;
  onClose: () => void;
}

const LoadingOverlay: React.FC<LoadingOverlayProps> = React.memo(({ loadingServerId, onClose }) => {
  const { t } = useTranslation();

  return (
    <div className="fixed top-0 z-1 flex items-center justify-center w-full h-full">
      <div className="floating relative flex flex-col items-center w-[300px] h-[100px] pt-[25px] pointer-events-auto bg-card-background rounded-[2px] outline outline-list-border -outline-offset-1">
        <div className="max-w-full px-[24px] truncate leading-[20px]">{t('connecting-server', { '0': loadingServerId })}</div>
        <div className="shrink-0 w-[256px] h-[12px] mt-[15px] bg-[url('/icon_loading.gif')]" />
        <div
          className="absolute top-[5px] right-[6px] w-[18px] h-[18px] cursor-pointer bg-[url('/loading_close.png')] bg-position-[0_0] hover:bg-position-[-18px_0] active:bg-position-[-36px_0]"
          onClick={onClose}
        />
      </div>
    </div>
  );
});

LoadingOverlay.displayName = 'LoadingOverlay';

export default LoadingOverlay;
