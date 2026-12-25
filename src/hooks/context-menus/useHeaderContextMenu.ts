import { useCallback } from 'react';

import type * as Types from '@/types';

import { LOCALES } from '@/shared/locales';

import { openSystemSetting, openChangeTheme, openAboutUs, openNetworkDiagnosis } from '@/actions';

import { ContextMenu } from '@/utils/context-menu';
import { Env } from '@/utils/env';

interface UseHeaderContextMenuProps {
  user: Pick<Types.User, 'userId'>;
  onChangeLocale: (code: Types.Locale) => void;
  onLogout: () => void;
  onExit: () => void;
}

export const useHeaderContextMenu = ({ user, onChangeLocale, onLogout, onExit }: UseHeaderContextMenuProps): Types.ContextMenuBuilder => {
  const buildContextMenu = useCallback(
    () =>
      new ContextMenu()
        .addSystemSettingOption(() => openSystemSetting(user.userId))
        .addChangeThemeOption(() => openChangeTheme())
        .addFeedbackOption(() => window.open(`${Env.get().WEBSITE_PUBLIC_URL}/feedback`, '_blank'))
        .addLocaleSelectOption({ locales: LOCALES }, (code) => (code ? onChangeLocale(code) : null))
        .addHelpCenterOption(
          {
            onFaqClick: () => window.open(`${Env.get().WEBSITE_PUBLIC_URL}/#faq`, '_blank'),
            onAgreementClick: () => window.open(`${Env.get().WEBSITE_PUBLIC_URL}/terms`, '_blank'),
            onSpecificationClick: () => window.open(`${Env.get().WEBSITE_PUBLIC_URL}/rules`, '_blank'),
            onContactUsClick: () => window.open(`${Env.get().WEBSITE_PUBLIC_URL}/contact`, '_blank'),
            onAboutUsClick: () => openAboutUs(),
          },
          () => {},
        )
        .addNetworkDiagnosisOption(() => openNetworkDiagnosis())
        .addLogoutOption(onLogout)
        .addExitOption(onExit)
        .build(),
    [user.userId, onChangeLocale, onLogout, onExit],
  );

  return { buildContextMenu };
};
