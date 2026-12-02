import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';

import type * as Types from '@/types';
import { Permission } from '@/types';

import { openServerSetting, favoriteServer, terminateMember } from '@/services';

import ContextMenu from '@/utils/context-menu';

interface UseServerCardCtxMenuProps {
  user: Pick<Types.User, 'userId'>;
  server: Pick<Types.Server, 'serverId' | 'permissionLevel' | 'isFavorite'>;
  onJoinServer: () => void;
}

export const useServerCardCtxMenu = ({ user, server, onJoinServer }: UseServerCardCtxMenuProps): Types.ContextMenuBuilder => {
  const { t } = useTranslation();
  const canTerminateSelfMembership = server.permissionLevel >= Permission.Member && server.permissionLevel < Permission.ServerOwner;

  const buildContextMenu = useCallback(
    () =>
      new ContextMenu()
        .addJoinServerOption(onJoinServer)
        .addViewServerInfoOption({ disabled: false }, () => openServerSetting(user.userId, server.serverId))
        .addFavoriteServerOption({ isFavorite: server.isFavorite }, () => favoriteServer(server.serverId))
        .addTerminateSelfMembershipOption({ show: canTerminateSelfMembership }, () => terminateMember(user.userId, server.serverId, t('self')))
        .build(),
    [user, server, onJoinServer, canTerminateSelfMembership, t],
  );

  return { buildContextMenu };
};
