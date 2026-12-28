import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

import * as ipc from '@/main/ipc';

const VISIBLE_MS = 3_000;

// Confirms a new favourite in the middle of the main window, whichever window asked for it.
const FavoriteTip: React.FC = React.memo(() => {
  const { t } = useTranslation();
  const [isVisible, setIsVisible] = useState<boolean>(false);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;

    const unsubscribe = ipc.socket.on('serverUpdate', (...args) => {
      if (!args.some(({ update }) => update.properties?.isFavorite)) return;
      clearTimeout(timer);
      setIsVisible(true);
      timer = setTimeout(() => setIsVisible(false), VISIBLE_MS);
    });

    return () => {
      clearTimeout(timer);
      unsubscribe();
    };
  }, []);

  if (!isVisible) return null;

  return (
    <div
      className="fixed top-1/2 left-1/2 z-10000 flex gap-[5px] items-center w-[256px] min-h-[70px] px-[10px] py-[12px] leading-[15px] -translate-1/2 pointer-events-none bg-card-background rounded-[3px] [border-image:url('/toolwindow_bg.png')_3_fill_/_3px]"
      role="status"
    >
      <div className="shrink-0 w-[16px] h-[16px] bg-[url('/pic_ok.png')] bg-contain" />
      {t('favorite-success')}
    </div>
  );
});

FavoriteTip.displayName = 'FavoriteTip';

export default FavoriteTip;
