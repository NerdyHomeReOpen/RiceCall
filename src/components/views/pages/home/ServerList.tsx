import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';

import type * as Types from '@/types';

import ServerCard from './ServerCard';
import RecommendServerCard from './RecommendServerCard';

interface ServerListProps {
  title: string;
  servers: (Types.MyServer | Types.RecommendServer)[];
  isRecentList?: boolean;
}

const ServerList: React.FC<ServerListProps> = React.memo(({ title, servers, isRecentList = false }) => {
  const { t } = useTranslation();
  const [isExpanded, setIsExpanded] = useState(false);
  const displayedServers = isExpanded ? servers : servers.slice(0, 6);
  const canExpand = servers.length > 6;

  const handleExpandButtonClick = () => {
    setIsExpanded((prev) => !prev);
  };

  return (
    <section className="flex flex-col gap-[10px] items-center w-full max-w-[808px]">
      <div className="w-full min-h-[22px] text-[18px] font-bold leading-[22px] text-text-section-title">{title}</div>
      {/* Always three in a row: in a narrow window the space between them shrinks. */}
      <div className="grid grid-cols-[repeat(3,256px)] gap-y-[10px] justify-between w-full">
        {displayedServers.map((server) =>
          'online' in server ? <RecommendServerCard key={server.serverId} recommendServer={server} /> : <ServerCard key={server.serverId} server={server} isInRecentList={isRecentList} />,
        )}
      </div>
      {canExpand && (
        <div
          className={`expand-button before:w-[16px] before:h-[16px] before:content-[''] before:bg-[url('/btn_fold_person.png')] before:bg-position-[0_0] hover:before:bg-position-[-16px_0] active:before:bg-position-[-32px_0] ${isExpanded ? 'before:transform-[rotate(180deg)]' : ''}`}
          onClick={handleExpandButtonClick}
        >
          {isExpanded ? t('view-less') : t('view-more')}
        </div>
      )}
    </section>
  );
});

ServerList.displayName = 'ServerList';

export default ServerList;
