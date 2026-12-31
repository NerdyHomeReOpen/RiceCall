import React from 'react';

import type * as Types from '@/types';

import ChannelTab from './ChannelTab';

interface CategoryTabProps {
  channels: Types.MyChannel[];
  category: Types.MyChannel;
  // The place that the list shows, which is what will be saved.
  order: number;
  selectedChannelId: string | null;
  onSelect: (channelId: string | null) => void;
}

const CategoryTab: React.FC<CategoryTabProps> = React.memo(({ channels, category, order, selectedChannelId, onSelect }) => {
  const isSelected = selectedChannelId === category.channelId;

  const handleTabClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    onSelect(isSelected ? null : category.channelId);
  };

  return (
    <>
      <div className={`relative flex gap-[2px] items-center h-[25px] py-[2px] pr-[20px] pl-[10px] ${isSelected ? 'bg-list-selected' : 'hover:bg-list-hover'}`} onClick={handleTabClick}>
        <div
          className={`inline-block min-w-[14px] min-h-[14px] cursor-pointer bg-[url('/channel/channelIcon.png')] bg-no-repeat bg-auto ${category.isLobby ? 'bg-position-[-56px_-14px]' : { public: 'bg-position-[-14px_0]', member: 'bg-position-[-14px_-14px]', private: 'bg-position-[-28px_-14px]', readonly: 'bg-position-[-42px_-14px]' }[category.visibility]}`}
        />
        <div className="inline-flex overflow-hidden text-ellipsis text-text-color-secondary whitespace-nowrap">
          {category.name}
          <div className="ml-[5px] text-text-warning">{`(${order})`}</div>
        </div>
      </div>
      <div className="flex flex-col *:pl-[25px]">
        {channels.map((c, index) => (
          <ChannelTab key={c.channelId} channel={c} order={index} selectedChannelId={selectedChannelId} onSelect={onSelect} />
        ))}
      </div>
    </>
  );
});

CategoryTab.displayName = 'CategoryTab';

export default CategoryTab;
