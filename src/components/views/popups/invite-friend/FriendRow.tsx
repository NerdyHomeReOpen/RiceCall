import React from 'react';
import Image from 'next/image';

import type * as Types from '@/types';

import { DEFAULT_USER_AVATAR_URL } from '@/constants';

interface FriendRowProps {
  friend: Types.MyFriend;
  isSelected: boolean;
  onSelect: (friend: Types.MyFriend) => void;
}

const FriendRow: React.FC<FriendRowProps> = React.memo(({ friend, isSelected, onSelect }) => {
  const { note } = friend.properties;
  const name = note ? `${note} (${friend.name})` : friend.name;

  const handleClick = () => {
    onSelect(friend);
  };

  return (
    <button type="button" className={`invite-row friend-item ${isSelected ? 'selected' : ''}`} aria-pressed={isSelected} data-tooltip={name} onClick={handleClick}>
      <Image src={friend.avatarUrl || DEFAULT_USER_AVATAR_URL} alt="friend_avatar" width={20} height={20} loading="lazy" draggable="false" />
      {friend.vip > 0 && <span className={`vip-icon vip-${friend.vip} mr-[-6px] mb-[6px]`} />}
      <span className="truncate mb-[6px]">{name}</span>
    </button>
  );
});

FriendRow.displayName = 'FriendRow';

export default FriendRow;
