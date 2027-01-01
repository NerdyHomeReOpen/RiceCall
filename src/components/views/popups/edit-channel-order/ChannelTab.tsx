import React from 'react';

import type * as Types from '@/types';

interface ChannelTabProps {
  channel: Types.MyChannel;
  // The place that the list shows, which is what will be saved.
  order: number;
  selectedChannelId: string | null;
  onSelect: (channelId: string | null) => void;
}

const ChannelTab: React.FC<ChannelTabProps> = React.memo(({ channel, order, selectedChannelId, onSelect }) => {
  const isSelected = selectedChannelId === channel.channelId;

  const handleTabClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    onSelect(isSelected ? null : channel.channelId);
  };

  return (
    <div className={`relative flex gap-[2px] items-center h-[25px] py-[2px] pr-[20px] pl-[10px] ${isSelected ? 'bg-list-selected' : 'hover:bg-list-hover'}`} onClick={handleTabClick}>
      <div
        className={`inline-block min-w-[14px] min-h-[14px] cursor-pointer bg-[url('/channel/channelIcon.png')] bg-no-repeat bg-auto ${channel.isLobby ? 'bg-position-[-56px_-14px]' : { public: 'bg-position-[-14px_0]', member: 'bg-position-[-14px_-14px]', private: 'bg-position-[-28px_-14px]', readonly: 'bg-position-[-42px_-14px]' }[channel.visibility]}`}
      />
      <div className="inline-flex overflow-hidden text-ellipsis text-text-color-secondary whitespace-nowrap">
        {channel.name}
        <div className="ml-[5px] text-text-warning">{`(${order})`}</div>
      </div>
    </div>
  );
});

ChannelTab.displayName = 'ChannelTab';

export default ChannelTab;
