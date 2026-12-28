import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

import * as ipc from '@/main/ipc';

import { isElectron } from '@/utils/platform';

interface WindowButtonsProps {
  id: string;
}

const BUTTON_CLASS =
  'shrink-0 w-[19px] h-[19px] cursor-pointer bg-transparent bg-no-repeat bg-position-[0_0] hover:bg-position-[-19px_0] active:bg-position-[-38px_0] disabled:bg-position-[-57px_0] [-webkit-app-region:no-drag]';

const WindowButtons: React.FC<WindowButtonsProps> = React.memo(({ id }) => {
  const { t } = useTranslation();
  const [isMaximized, setIsMaximized] = useState(false);

  const handleMinimizeButtonClick = () => {
    ipc.window.minimize(id);
  };

  const handleMaximizeButtonClick = () => {
    ipc.window.maximize();
  };

  const handleRestoreButtonClick = () => {
    ipc.window.unmaximize();
  };

  const handleCloseButtonClick = () => {
    ipc.popup.close(id);
  };

  useEffect(() => {
    const unsubscribes = [ipc.window.onMaximize(() => setIsMaximized(true)), ipc.window.onUnmaximize(() => setIsMaximized(false))];
    return () => unsubscribes.forEach((unsubscribe) => unsubscribe());
  }, []);

  return (
    <div className="absolute top-[6px] right-[7px] flex gap-[5px]">
      <button type="button" className={`${BUTTON_CLASS} bg-[url('/im/icon_Minsize.png')]`} title={t('minimize')} onClick={handleMinimizeButtonClick} />
      {isMaximized ? (
        <button type="button" className={`${BUTTON_CLASS} bg-[url('/im/icon_Restore.png')]`} title={t('restore')} onClick={handleRestoreButtonClick} />
      ) : (
        // On the web a window cannot be maximized.
        <button type="button" className={`${BUTTON_CLASS} bg-[url('/im/icon_Maxsize.png')]`} title={t('maximize')} onClick={handleMaximizeButtonClick} disabled={!isElectron()} />
      )}
      <button type="button" className={`${BUTTON_CLASS} bg-[url('/im/icon_Close.png')]`} title={t('close')} onClick={handleCloseButtonClick} />
    </div>
  );
});

WindowButtons.displayName = 'WindowButtons';

export default WindowButtons;
