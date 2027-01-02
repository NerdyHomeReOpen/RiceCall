import { useCallback } from 'react';

import type * as Types from '@/types';
import { Permission } from '@/types';

import { applyMember, openServerSetting, openEditNickname, favoriteServer } from '@/actions';

import { ContextMenu } from '@/utils/context-menu';
import { Env } from '@/utils/env';

interface UseServerSettingContextMenuProps {
  user: Pick<Types.MyUser, 'userId' | 'globalPermissionLevel'>;
  currentServer: Pick<Types.MyServer, 'serverId' | 'properties' | 'receiveApply'>;
  onViewAdmins: () => void;
  onLocateMe: () => void;
}

export const useServerSettingContextMenu = ({ user, currentServer, onViewAdmins, onLocateMe }: UseServerSettingContextMenuProps): Types.ContextMenuBuilder => {
  const effectivePermissionLevel = Math.max(user.globalPermissionLevel, currentServer.properties.serverPermissionLevel);

  const buildContextMenu = useCallback(
    () =>
      new ContextMenu()
        .addApplyMemberOption({ isShown: effectivePermissionLevel < Permission.Member }, () => applyMember(user.userId, currentServer.serverId, currentServer.receiveApply))
        .addServerSettingOption({ isShown: effectivePermissionLevel >= Permission.ServerAdmin }, () => openServerSetting(user.userId, currentServer.serverId))
        .addViewServerAdminsOption(() => onViewAdmins())
        .addSeparator()
        .addEditNicknameOption({ isShown: effectivePermissionLevel >= Permission.Member }, () => openEditNickname(user.userId, currentServer.serverId))
        .addMemberGroupChatOption({ isShown: effectivePermissionLevel >= Permission.Member })
        .addLocateMeOption(() => onLocateMe())
        .addSeparator()
        .addReportOption(() => window.open(`${Env.get().WEBSITE_PUBLIC_URL}/report?type=server&id=${encodeURIComponent(currentServer.serverId)}`, '_blank'))
        .addFavoriteServerOption({ isFavorite: currentServer.properties.isFavorite }, () => favoriteServer(currentServer.serverId))
        .build(),
    [user, currentServer, effectivePermissionLevel, onViewAdmins, onLocateMe],
  );

  return { buildContextMenu };
};
