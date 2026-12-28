import React, { useState } from 'react';

import type * as Types from '@/types';

import FriendRow from './FriendRow';

interface FriendGroupProps {
  friendGroup: Types.MyFriendGroup;
  friends: Types.MyFriend[];
  selectedUserIdSet: Set<Types.User['userId']>;
  onSelect: (friend: Types.MyFriend) => void;
  onSelectMany: (friends: Types.MyFriend[], isSelected: boolean) => void;
}

const FriendGroup: React.FC<FriendGroupProps> = React.memo(({ friendGroup, friends, selectedUserIdSet, onSelect, onSelectMany }) => {
  const [isExpanded, setIsExpanded] = useState<boolean>(true);
  const isAllSelected = friends.length > 0 && friends.every((friend) => selectedUserIdSet.has(friend.userId));

  const handleTitleClick = () => {
    setIsExpanded((prev) => !prev);
  };

  const handleSelectChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    onSelectMany(friends, e.target.checked);
  };

  return (
    <>
      <div className="flex items-center h-[27px] px-[5px] pb-px text-text-color-secondary">
        <div className="flex flex-1 gap-[6px] items-center min-w-0 cursor-pointer" onClick={handleTitleClick}>
          <div className={`shrink-0 w-[14px] h-[14px] bg-[url('/channel/channelIcon.png')] bg-no-repeat ${isExpanded ? 'bg-position-[-14px_0]' : 'bg-position-[0_0]'}`} />
          <div className="truncate">{friendGroup.name}</div>
          <div className="shrink-0 ml-[-3px]">({friends.length})</div>
        </div>
        <input name={`select-group-${friendGroup.friendGroupId}`} type="checkbox" aria-label={friendGroup.name} checked={isAllSelected} disabled={!friends.length} onChange={handleSelectChange} />
      </div>
      {isExpanded && friends.map((friend) => <FriendRow key={friend.userId} friend={friend} isSelected={selectedUserIdSet.has(friend.userId)} onSelect={onSelect} />)}
    </>
  );
});

FriendGroup.displayName = 'FriendGroup';

export default FriendGroup;
