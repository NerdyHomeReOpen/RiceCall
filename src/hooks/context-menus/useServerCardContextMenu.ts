import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';

import type * as Types from '@/types';
import { Permission } from '@/types';

import { openServerSetting, favoriteServer, removeRecentServer, terminateMember } from '@/actions';

import { ContextMenu } from '@/utils/context-menu';

interface UseServerCardContextMenuProps {
  user: Pick<Types.User, 'userId'>;
  server: Pick<Types.MyServer, 'serverId' | 'properties'>;
  isInRecentList: boolean;
  onJoinServer: () => void;
}

export const useServerCardContextMenu = ({ user, server, isInRecentList, onJoinServer }: UseServerCardContextMenuProps): Types.ContextMenuBuilder => {
  const { t } = useTranslation();
  const canTerminateSelfMembership = server.properties.serverPermissionLevel >= Permission.Member && server.properties.serverPermissionLevel < Permission.ServerOwner;

  const buildContextMenu = useCallback(
    () =>
      new ContextMenu()
        .addJoinServerOption(onJoinServer)
        .addViewServerInfoOption(() => openServerSetting(user.userId, server.serverId))
        .addFavoriteServerOption({ isFavorite: server.properties.isFavorite }, () => favoriteServer(server.serverId))
        .addTerminateSelfMembershipOption({ isShown: canTerminateSelfMembership }, () => terminateMember(user.userId, server.serverId, t('self')))
        .addRemoveServerFromListOption({ isShown: isInRecentList }, () => removeRecentServer(server.serverId))
        .build(),
    [user, server, isInRecentList, onJoinServer, canTerminateSelfMembership, t],
  );

  return { buildContextMenu };
};
