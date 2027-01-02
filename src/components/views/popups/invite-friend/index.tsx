import React, { useMemo, useState } from 'react';
import { shallowEqual } from 'react-redux';
import { useTranslation } from 'react-i18next';

import type * as Types from '@/types';
import { RelationStatus } from '@/types';

import { inviteFriendsToServer } from '@/actions';

import { useLoadedServer } from '@/hooks/useLoaded';
import { usePopupSubmit } from '@/hooks/usePopupSubmit';
import { useAppSelector } from '@/hooks/useStore';

import { getDefaultFriendGroup } from '@/utils/default';
import { isSearchMatch } from '@/utils/search';

import FriendGroup from './FriendGroup';
import FriendRow from './FriendRow';

type InviteFriendPopupProps = Types.PopupProps<'inviteFriend'>;

const InviteFriendPopup: React.FC<InviteFriendPopupProps> = React.memo(({ id, userId, serverId }) => {
  const { t } = useTranslation();
  const submitAndClose = usePopupSubmit(id);
  const server = useLoadedServer(userId, serverId);
  const friends = useAppSelector((state) => state.friends.data, shallowEqual);
  const friendGroups = useAppSelector((state) => state.friendGroups.data, shallowEqual);
  const [query, setQuery] = useState<string>('');
  const [selectedUserIds, setSelectedUserIds] = useState<Types.User['userId'][]>([]);
  const defaultFriendGroup = useMemo(() => getDefaultFriendGroup({ name: t('my-friends'), order: 0 }), [t]);
  const availableFriends = friends.filter((f) => !f.properties.isBlocked && f.properties.relationStatus === RelationStatus.Friend);
  const listedFriends = availableFriends.filter((f) => isSearchMatch([f.name, f.properties.note], query)).sort((a, b) => a.name.localeCompare(b.name));

  // In the order in which they were chosen, without anyone who stopped being a friend in the meantime.
  const selectedFriends = selectedUserIds.flatMap((userId) => availableFriends.find((f) => f.userId === userId) ?? []);

  const selectedUserIdSet = new Set(selectedUserIds);
  const sortedFriendGroups = [defaultFriendGroup, ...friendGroups].sort((a, b) => a.order - b.order);

  const handleSelect = ({ userId }: Types.MyFriend) => {
    setSelectedUserIds((prev) => (prev.includes(userId) ? prev.filter((id) => id !== userId) : [...prev, userId]));
  };

  const handleQueryChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setQuery(e.target.value);
  };

  const handleInviteFriendButtonClick = () => {
    if (!server || selectedFriends.length === 0) return;

    inviteFriendsToServer(
      selectedFriends.map((friend) => friend.userId),
      server,
      submitAndClose,
    );
  };

  return (
    <div className="popup-wrapper pt-[14px] pr-[16px] pb-[12px] pl-[13px] bg-background">
      <div className="flex shrink-0 gap-[10px] h-[34px]">
        <div className="search-field">
          <input
            name="query"
            type="text"
            className="flex-1 min-w-0 h-full placeholder:text-text-color-quinary"
            placeholder={t('search-friend-placeholder')}
            value={query}
            onChange={handleQueryChange}
          />
          <div className="shrink-0 w-[16px] h-[16px] bg-[url('/icon_search.png')]" />
        </div>
        <button type="button" className="invite-button" disabled={!server || selectedFriends.length === 0} onClick={handleInviteFriendButtonClick}>
          {t('invite')}
        </button>
      </div>
      <div className="grid flex-1 grid-cols-[189px_minmax(0,1fr)_189px] min-h-0 mt-[10px]">
        <div className="overflow-y-auto bg-invite-list" data-list="friends">
          {sortedFriendGroups.map((friendGroup) => (
            <FriendGroup
              key={friendGroup.friendGroupId}
              friendGroup={friendGroup}
              friends={listedFriends.filter((f) => (f.properties.friendGroupId || '') === (friendGroup.friendGroupId || ''))}
              selectedUserIdSet={selectedUserIdSet}
              onSelect={handleSelect}
            />
          ))}
        </div>
        <div className="w-[18px] h-[20px] mt-[100px] mx-auto bg-[url('/channel/icon_invitespliter.png')]" />
        <div className="overflow-y-auto bg-invite-list" data-list="chosen">
          {selectedFriends.map((friend) => (
            <FriendRow key={friend.userId} friend={friend} isSelected={false} onSelect={handleSelect} />
          ))}
        </div>
      </div>
    </div>
  );
});

InviteFriendPopup.displayName = 'InviteFriendPopup';

export default InviteFriendPopup;
