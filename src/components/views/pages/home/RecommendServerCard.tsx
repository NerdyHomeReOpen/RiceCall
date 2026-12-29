import React from 'react';
import Image from 'next/image';
import { shallowEqual } from 'react-redux';
import { useTranslation } from 'react-i18next';

import type * as Types from '@/types';

import { useAppSelector } from '@/hooks/useStore';
import { useRecommendServerContextMenu } from '@/hooks/context-menus/useRecommendServerContextMenu';

import { useContextMenu } from '@/providers/ContextMenu';
import { useLoading } from '@/providers/Loading';

import { DEFAULT_SERVER_AVATAR_URL } from '@/constants';

interface RecommendServerCardProps {
  recommendServer: Types.RecommendServer;
}

const RecommendServerCard: React.FC<RecommendServerCardProps> = React.memo(({ recommendServer }) => {
  const { t } = useTranslation();
  const { showContextMenu } = useContextMenu();
  const { getIsLoading, loadServer } = useLoading();

  const user = useAppSelector(
    (state) => ({
      userId: state.user.data.userId,
      currentServerId: state.user.data.currentServerId,
    }),
    shallowEqual,
  );

  const joinServer = () => {
    if (getIsLoading() || user.currentServerId === recommendServer.serverId) return;
    loadServer(recommendServer.serverId, recommendServer.specialId || recommendServer.displayId);
  };

  const { buildContextMenu: buildServerCardContextMenu } = useRecommendServerContextMenu({ user, recommendServer, onJoinServer: joinServer });

  const handleServerCardClick = () => {
    joinServer();
  };

  const handleServerCardContextMenu = (e: React.MouseEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    const { clientX: x, clientY: y } = e;
    showContextMenu(x, y, 'right-bottom', buildServerCardContextMenu());
  };

  return (
    <div
      className="flex items-center w-[256px] h-[84px] p-[9px] cursor-pointer bg-card-background border border-card-border"
      onClick={handleServerCardClick}
      onContextMenu={handleServerCardContextMenu}
    >
      <div className="shrink-0 w-[60px] h-[60px]">
        <Image src={recommendServer.avatarUrl || DEFAULT_SERVER_AVATAR_URL} alt="server_avatar" width={60} height={60} loading="lazy" draggable="false" />
      </div>
      <div className="flex flex-1 flex-col justify-between min-w-0 h-full ml-[10px] leading-[16px]">
        <div className="truncate text-text-link">{recommendServer.name}</div>
        <div className="flex items-center text-text-color-quaternary">{`ID: ${recommendServer.specialId || recommendServer.displayId}`}</div>
        <div className="min-h-[16px] truncate text-text-color-quaternary">{recommendServer.slogan}</div>
        <div className="truncate text-text-color-quaternary">
          {t('online')}: {recommendServer.online}
        </div>
      </div>
    </div>
  );
});

RecommendServerCard.displayName = 'RecommendServerCard';

export default RecommendServerCard;
