import React from 'react';
import Image from 'next/image';

import type * as Types from '@/types';

import { DEFAULT_SERVER_AVATAR_URL } from '@/constants';

interface ServerCardProps {
  server: Types.SharedServer;
  children: React.ReactNode;
  onServerSelect: (server: Types.Server) => void;
}

const ServerCard: React.FC<ServerCardProps> = React.memo(({ server, children, onServerSelect }) => {
  const handleServerDoubleClick = () => {
    onServerSelect(server);
  };

  return (
    <div className="profile-card" onDoubleClick={handleServerDoubleClick}>
      <Image src={server.avatarUrl || DEFAULT_SERVER_AVATAR_URL} alt="server_avatar" width={36} height={36} loading="lazy" draggable="false" />
      <div className="flex flex-1 flex-col self-start gap-[4px] min-w-0 -mt-[2px] leading-[16px]">
        <div className="truncate">{server.name}</div>
        <div className="flex items-center h-[16px] text-text-color-quinary">{children}</div>
      </div>
    </div>
  );
});

ServerCard.displayName = 'ServerCard';

export default ServerCard;
