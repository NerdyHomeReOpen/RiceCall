import React, { useState } from 'react';

import type * as Types from '@/types';

import FriendRow from './FriendRow';

interface FriendGroupProps {
  friendGroup: Types.MyFriendGroup;
  friends: Types.MyFriend[];
  selectedUserIdSet: Set<Types.User['userId']>;
  onSelect: (friend: Types.MyFriend) => void;
}

const FriendGroup: React.FC<FriendGroupProps> = React.memo(({ friendGroup, friends, selectedUserIdSet, onSelect }) => {
  const [isExpanded, setIsExpanded] = useState<boolean>(true);

  const handleTitleClick = () => {
    setIsExpanded((prev) => !prev);
  };

  return (
    <>
      <div className="flex gap-[6px] items-center h-[27px] px-[5px] pb-px text-text-color-secondary cursor-pointer" onClick={handleTitleClick}>
        <div className={`shrink-0 w-[14px] h-[14px] bg-[url('/channel/channelIcon.png')] bg-no-repeat ${isExpanded ? 'bg-position-[-14px_0]' : 'bg-position-[0_0]'}`} />
        <div className="truncate">{friendGroup.name}</div>
        <div className="shrink-0 ml-[-3px]">({friends.length})</div>
      </div>
      {isExpanded && friends.map((friend) => <FriendRow key={friend.userId} friend={friend} isSelected={selectedUserIdSet.has(friend.userId)} onSelect={onSelect} />)}
    </>
  );
});

FriendGroup.displayName = 'FriendGroup';

export default FriendGroup;
