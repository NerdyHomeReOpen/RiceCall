'use client';

import dynamic from 'next/dynamic';
import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

import type * as Types from '@/types';

import * as ipc from '@/main/ipc';

import { WindowNameContext } from '@/hooks/useWindowName';

import StoreSyncer from '@/providers/StoreSyncer';

import PopupHeader from '@/components/layout/popup-header';
import { buildPopup } from '@/components/views/popups/popup-registry';

import { afterFirstPaint } from '@/utils/first-paint';

const PopupPageComponent: React.FC = React.memo(() => {
  const { t } = useTranslation();
  const [popup, setPopup] = useState<Types.Popup | null>(null);
  const [name, setName] = useState<string | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const handleMaximize = () => {
    if (isFullscreen) return;
    ipc.window.maximize();
  };

  const handleUnmaximize = () => {
    if (!isFullscreen) return;
    ipc.window.unmaximize();
  };

  const handleMinimize = () => {
    if (!popup?.id) return;
    ipc.window.minimize(popup.id);
  };

  const handleClose = () => {
    if (!popup?.id) return;
    ipc.popup.close(popup.id);
  };

  useEffect(() => {
    const unsubscribes = [ipc.window.onUnmaximize(() => setIsFullscreen(false)), ipc.window.onMaximize(() => setIsFullscreen(true))];
    return () => unsubscribes.forEach((unsubscribe) => unsubscribe());
  }, []);

  useEffect(() => {
    if (!window.location.search) return;
    const params = new URLSearchParams(window.location.search);
    const type = params.get('type') as Types.PopupType;
    const id = params.get('id') as string;
    setPopup(buildPopup(id, { type, data: ipc.initialData.get(id) } as Types.PopupData));
  }, []);

  // The values that a window reads come later, into a layout that stays as it is.
  useEffect(() => {
    if (popup) return afterFirstPaint(ipc.popup.tellDrawn);
  }, [popup]);

  return (
    <>
      <StoreSyncer.Slave />
      {popup && (
        <div className={`${popup.hideFrame || isFullscreen ? '' : 'popup-frame'} relative flex flex-1 flex-col min-h-0 overflow-hidden`}>
          {!popup.hideHeader && (
            <PopupHeader
              title={popup.getTitle(t, name)}
              buttons={popup.buttons}
              popupType={popup.type}
              isFullscreen={isFullscreen}
              onMinimize={handleMinimize}
              onMaximize={handleMaximize}
              onRestore={handleUnmaximize}
              onClose={handleClose}
            />
          )}
          <WindowNameContext value={setName}>{popup.node()}</WindowNameContext>
        </div>
      )}
    </>
  );
});

PopupPageComponent.displayName = 'PopupPageComponent';

const PopupPage = dynamic(() => Promise.resolve(PopupPageComponent), { ssr: false });

export default PopupPage;
