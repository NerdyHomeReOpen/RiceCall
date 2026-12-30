import type { ReactNode } from 'react';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import type * as Types from '@/types';

import Logger from '@/utils/logger';
import { showFailure } from '@/utils/show-failure';

import { eventEmitter } from '@/main/event';
import { answerPopup } from '@/main/popup/web-answers';
import { loginPageDialog } from '@/main/web-store';

import PopupHeader from '@/components/layout/popup-header';
import MaximizedPopup from '@/components/features/maximized-popup';
import { buildPopup } from '@/components/views/popups/popup-registry';

// A popup that is opened again starts anew, as a new window does on the desktop, although it keeps its id.
type OpenPopup = Types.Popup & { key: number; zIndex: number };

interface InAppPopupProviderProps {
  children: ReactNode;
}

const InAppPopupProvider = ({ children }: InAppPopupProviderProps): React.JSX.Element => {
  const { t } = useTranslation();
  const [popups, setPopups] = useState<OpenPopup[]>([]);
  const [minimizedIds, setMinimizedIds] = useState<Set<string>>(new Set());
  const holdingPopupIdRef = useRef<string | null>(null);
  const topZIndexRef = useRef(201);
  const lastKeyRef = useRef(0);
  const popupsRef = useRef<OpenPopup[]>([]);
  const minimizedPopups = popups.filter((p) => minimizedIds.has(p.id));

  // Two popups can be asked for before React renders the first one, so the list itself has to be current at once.
  const updatePopups = useCallback((update: (popups: OpenPopup[]) => OpenPopup[]) => {
    popupsRef.current = update(popupsRef.current);
    setPopups(popupsRef.current);
  }, []);

  // Every way out of a popup passes here: its buttons, the cross and a new popup with the same ID.
  const close = useCallback(
    (id: string) => {
      answerPopup(id, null);

      setMinimizedIds((prev) => {
        const next = new Set(prev);
        next.delete(id);
        return next;
      });

      updatePopups((prev) => prev.filter((p) => p.id !== id));
    },
    [updatePopups],
  );

  const minimize = useCallback((id: string) => {
    setMinimizedIds((prev) => {
      const next = new Set(prev);
      next.add(id);
      return next;
    });
  }, []);

  const restore = useCallback((id: string) => {
    setMinimizedIds((prev) => {
      const next = new Set(prev);
      next.delete(id);
      return next;
    });
  }, []);

  const fill = useCallback(
    async (key: number, type: Types.PopupType, load: Types.PopupLoad) => {
      const result = await load();

      // Closed or replaced in the meantime, so nobody waits for the data or the reason any more.
      if (!popupsRef.current.some((popup) => popup.key === key)) return;

      if (!result.ok) return showFailure(result.error);
      updatePopups((prev) => prev.map((popup) => (popup.key === key ? { ...popup, ...buildPopup(popup.id, { type, data: result.data } as Types.PopupData), position: popup.position } : popup)));
    },
    [updatePopups],
  );

  const open = useCallback(
    (type: Types.PopupType, id: string, initialData: unknown = {}, shouldForce = true, load?: Types.PopupLoad) => {
      new Logger('POPUP').info(`Opening ${type} Popup(${id})`);

      if (shouldForce) {
        close(id);
      } else {
        if (popupsRef.current.findIndex((p) => p.id === id) !== -1) {
          restore(id);
          const popupElement = document.querySelector(`[data-popup-id="${id}"]`) as HTMLElement;
          if (!popupElement) return;
          topZIndexRef.current++;
          popupElement.style.zIndex = `${topZIndexRef.current}`;
          return;
        }
      }

      // main/popup knows whether this popup type needs a load.
      const popup = buildPopup(id, { type, data: load ? null : initialData } as Types.PopupData | Types.EmptyPopupData);

      const screenWidth = window.innerWidth;
      const screenHeight = window.innerHeight;
      const popupWidth = popup.size.width;
      const popupHeight = popup.size.height;
      const centerX = Math.max(0, (screenWidth - popupWidth) / 2);
      const centerY = Math.max(0, (screenHeight - popupHeight) / 2);
      const key = ++lastKeyRef.current;
      const zIndex = ++topZIndexRef.current;
      updatePopups((prev) => [...prev, { ...popup, key, zIndex, position: { top: centerY, left: centerX } }]);
      if (load) void fill(key, type, load);
    },
    [close, fill, restore, updatePopups],
  );

  useEffect(() => {
    eventEmitter.on('open-popup', open);
    const kept = loginPageDialog.take();
    if (kept) open(kept.type, kept.type, kept.data);

    return () => {
      eventEmitter.off('open-popup', open);
    };
  }, [open]);

  useEffect(() => {
    eventEmitter.on('close-popup', close);

    return () => {
      eventEmitter.off('close-popup', close);
    };
  }, [close]);

  useEffect(() => {
    eventEmitter.on('minimize-popup', minimize);

    return () => {
      eventEmitter.off('minimize-popup', minimize);
    };
  }, [minimize]);

  useEffect(() => {
    eventEmitter.on('restore-popup', restore);

    return () => {
      eventEmitter.off('restore-popup', restore);
    };
  }, [restore]);

  useEffect(() => {
    let startX = 0;
    let startY = 0;
    let popupStartX = 0;
    let popupStartY = 0;

    const handleMouseDown = (e: MouseEvent) => {
      const element = e.target as HTMLElement;
      const popupElement = element.closest('[data-popup-id]') as HTMLElement | null;
      if (!popupElement) return;
      topZIndexRef.current++;
      popupElement.style.zIndex = `${topZIndexRef.current}`;
      if (!element.closest('[data-draggable]')) return;
      const id = popupElement.getAttribute('data-popup-id');
      if (!id) return;
      holdingPopupIdRef.current = id;
      startX = e.clientX;
      startY = e.clientY;
      popupStartX = popupElement.offsetLeft;
      popupStartY = popupElement.offsetTop;
    };

    const handleMouseMove = (e: MouseEvent) => {
      const id = holdingPopupIdRef.current;
      if (!id) return;
      const popupElement = document.querySelector(`[data-popup-id="${id}"]`) as HTMLElement;
      if (!popupElement) return;
      const dx = e.clientX - startX;
      const dy = e.clientY - startY;
      let newLeft = popupStartX + dx;
      let newTop = popupStartY + dy;
      const popupWidth = popupElement.offsetWidth;
      const popupHeight = popupElement.offsetHeight;
      newLeft = Math.max(0, Math.min(newLeft, window.innerWidth - popupWidth));
      newTop = Math.max(0, Math.min(newTop, window.innerHeight - popupHeight));
      popupElement.style.left = `${newLeft}px`;
      popupElement.style.top = `${newTop}px`;
    };

    const handleMouseUp = () => {
      holdingPopupIdRef.current = null;
    };

    document.addEventListener('mousedown', handleMouseDown);
    document.addEventListener('mousemove', handleMouseMove);
    document.addEventListener('mouseup', handleMouseUp);

    return () => {
      document.removeEventListener('mousedown', handleMouseDown);
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
    };
  }, []);

  return (
    <>
      {popups.map((popup) => (
        <div
          key={popup.key}
          data-popup-id={popup.id}
          className={`${popup.hideFrame ? '' : 'popup-frame rounded-[3px]'} ${minimizedIds.has(popup.id) ? 'hidden' : 'flex'} floating flex-col absolute overflow-hidden`}
          style={{
            top: popup.position.top,
            left: popup.position.left,
            zIndex: popup.zIndex,
            height: popup.size.height,
            width: popup.size.width,
          }}
        >
          {!popup.hideHeader && (
            <PopupHeader
              title={popup.getTitle(t)}
              buttons={popup.buttons}
              popupType={popup.type}
              isFullscreen={false}
              onMinimize={() => minimize(popup.id)}
              onRestore={() => restore(popup.id)}
              onClose={() => close(popup.id)}
            />
          )}
          {popup.node()}
        </div>
      ))}
      {minimizedPopups.length > 0 && (
        <div className="fixed bottom-[12px] left-[12px] z-9999 flex flex-row flex-wrap gap-[6px] items-center">
          {minimizedPopups.map((popup) => (
            <MaximizedPopup key={popup.id} id={popup.id} title={popup.getTitle(t)} buttons={popup.buttons} onRestore={() => restore(popup.id)} />
          ))}
        </div>
      )}
      {children}
    </>
  );
};

InAppPopupProvider.displayName = 'InAppPopupProvider';

export default InAppPopupProvider;
