import React from 'react';
import Image from 'next/image';

import type * as Types from '@/types';

import { DEFAULT_SERVER_AVATAR_URL } from '@/constants';

interface SearchResultItemProps {
  server: Types.Server;
  onServerSelect: (server: Types.Server) => void;
}

const SearchResultItem: React.FC<SearchResultItemProps> = React.memo(({ server, onServerSelect }) => {
  const handleClick = () => {
    onServerSelect(server);
  };

  return (
    <div className="flex gap-[10px] items-start h-[42px] px-[9px] py-px cursor-pointer hover:bg-floating-selected" onClick={handleClick}>
      <Image className="shrink-0" src={server.avatarUrl || DEFAULT_SERVER_AVATAR_URL} alt="server_avatar" width={40} height={40} loading="lazy" draggable="false" />
      <div className="flex-1 min-w-0 mt-[-4px] leading-[20px]">
        <div className="truncate text-text-color-quaternary">{server.name}</div>
        <div className="flex gap-[2px] items-center text-floating-note">
          <div className="shrink-0 w-[12px] h-[12px] bg-[url('/channel/ID.png')] bg-no-repeat" />
          <div className="truncate">{server.specialId || server.displayId}</div>
        </div>
      </div>
    </div>
  );
});

SearchResultItem.displayName = 'SearchResultItem';

export default SearchResultItem;
