'use client';

import dynamic from 'next/dynamic';
import React, { useEffect, useState } from 'react';
import { Provider } from 'react-redux';

import type * as Types from '@/types';

import * as ipc from '@/main/ipc';

import { changeLocale, initI18n } from '@/i18n';

import { getTabColor, getTitleColor } from '@/utils/color';
import { getFontFamily } from '@/utils/default-font';
import Logger from '@/utils/logger';
import { applyThemeTint } from '@/utils/theme-tint';

import { store } from '@/store';

import ContextMenuProvider from '@/providers/ContextMenu';
import LoadingProvider from '@/providers/Loading';
import SoundPlayerProvider from '@/providers/SoundPlayer';
import ImageViewerProvider from '@/providers/ImageViewer';
import InAppPopupProvider from '@/providers/InAppPopup';
import TextFieldMenu from '@/providers/TextFieldMenu';

import Tooltip from '@/components/ui/tooltip';

interface ProvidersProps {
  children: React.ReactNode;
}

const ProvidersComponent = ({ children }: ProvidersProps) => {
  const [isI18nLoaded, setIsI18nLoaded] = useState(false);

  useEffect(() => {
    void initI18n({ getManifest: ipc.api.fetchManifest, getLocale: ipc.api.fetchLocale }).then(() => setIsI18nLoaded(true));
  }, []);

  useEffect(() => {
    const changeFont = () => {
      const fontFamily = getFontFamily(ipc.systemSettings.font.get(), ipc.systemSettings.locale.get());
      new Logger('FONT').info(`Font updated: ${fontFamily}`);
      for (const property of ['font-family', '--font-family']) document.body.style.setProperty(property, fontFamily, 'important');
    };

    changeFont();
    const unsubs = [ipc.systemSettings.font.onUpdate(changeFont), ipc.systemSettings.locale.onUpdate(changeFont)];
    return () => unsubs.forEach((unsub) => unsub());
  }, []);

  useEffect(() => {
    const changeFontSize = (fontSize: number | null) => {
      new Logger('FONT').info(`Font size updated: ${fontSize}`);
      if (!fontSize) return;
      document.body.style.setProperty('font-size', `${fontSize}px`, 'important');
    };

    changeFontSize(ipc.systemSettings.fontSize.get());
    const unsubscribe = ipc.systemSettings.fontSize.onUpdate(changeFontSize);
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    const changeTheme = (theme: Types.Theme | null) => {
      new Logger('THEME').info(`Theme updated: ${JSON.stringify(theme)}`);
      if (!theme) return;
      document.body.style.setProperty('--header-image', theme.headerImage, 'important');
      document.body.style.setProperty('--main-color', theme.mainColor, 'important');
      document.body.style.setProperty('--secondary-color', getTabColor(theme.secondaryColor, theme.mainColor), 'important');
      document.body.style.setProperty('--title-color', getTitleColor(theme.mainColor), 'important');
      void applyThemeTint(theme.mainColor);
    };

    changeTheme(ipc.customThemes.current.get());
    const unsubscribe = ipc.customThemes.current.onUpdate(changeTheme);
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (!isI18nLoaded) return;

    const applyLocale = (locale: Types.Locale) => {
      new Logger('LOCALE').info(`Locale updated: ${locale}`);
      if (!locale) return;
      changeLocale(locale);
    };

    applyLocale(ipc.systemSettings.locale.get());
    const unsubscribe = ipc.systemSettings.locale.onUpdate(applyLocale);
    return () => unsubscribe();
  }, [isI18nLoaded]);

  if (!isI18nLoaded) return null;

  return (
    <Provider store={store}>
      <LoadingProvider>
        <ContextMenuProvider>
          <TextFieldMenu />
          <SoundPlayerProvider>
            <ImageViewerProvider>
              <InAppPopupProvider>{children}</InAppPopupProvider>
            </ImageViewerProvider>
          </SoundPlayerProvider>
        </ContextMenuProvider>
      </LoadingProvider>
      <Tooltip />
    </Provider>
  );
};

ProvidersComponent.displayName = 'ProvidersComponent';

const Providers = dynamic(() => Promise.resolve(ProvidersComponent), { ssr: false });

export default Providers;
