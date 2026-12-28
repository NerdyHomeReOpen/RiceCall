import React, { useMemo, useState } from 'react';
import { shallowEqual } from 'react-redux';
import { useTranslation } from 'react-i18next';

import type * as Types from '@/types';
import { RelationStatus } from '@/types';

import * as ipc from '@/main/ipc';

import { openAlertDialog } from '@/actions';

import { usePopupSubmit } from '@/hooks/usePopupSubmit';
import { useAppSelector } from '@/hooks/useStore';

import { getDefaultFriendGroup } from '@/utils/default';
import { Env } from '@/utils/env';

import FriendGroup from './FriendGroup';
import FriendRow from './FriendRow';

type InviteFriendPopupProps = Types.PopupProps<'inviteFriend'>;

const InviteFriendPopup: React.FC<InviteFriendPopupProps> = React.memo(({ id, server }) => {
  const { t } = useTranslation();
  const submitAndClose = usePopupSubmit(id);
  const friends = useAppSelector((state) => state.friends.data, shallowEqual);
  const friendGroups = useAppSelector((state) => state.friendGroups.data, shallowEqual);
  const [query, setQuery] = useState<string>('');
  const [selectedUserIds, setSelectedUserIds] = useState<Types.User['userId'][]>([]);
  const defaultFriendGroup = useMemo(() => getDefaultFriendGroup({ name: t('my-friends'), order: 0 }), [t]);
  const availableFriends = friends.filter((f) => !f.properties.isBlocked && f.properties.relationStatus === RelationStatus.Friend);
  const listedFriends = availableFriends.filter((f) => f.name.includes(query)).sort((a, b) => a.name.localeCompare(b.name));

  // In the order in which they were chosen, without anyone who stopped being a friend in the meantime.
  const selectedFriends = selectedUserIds.flatMap((userId) => availableFriends.find((f) => f.userId === userId) ?? []);

  const selectedUserIdSet = new Set(selectedUserIds);
  const sortedFriendGroups = [defaultFriendGroup, ...friendGroups].sort((a, b) => a.order - b.order);
  const isAllSelected = listedFriends.length > 0 && listedFriends.every((f) => selectedUserIdSet.has(f.userId));

  const handleSelectMany = (changedFriends: Types.MyFriend[], isSelected: boolean) => {
    const changedUserIds = new Set(changedFriends.map((f) => f.userId));

    setSelectedUserIds((prev) => {
      const others = prev.filter((userId) => !changedUserIds.has(userId));
      if (!isSelected) return others;
      return [...prev, ...[...changedUserIds].filter((userId) => !prev.includes(userId))];
    });
  };

  const handleSelect = (friend: Types.MyFriend) => {
    handleSelectMany([friend], !selectedUserIdSet.has(friend.userId));
  };

  const handleQueryChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setQuery(e.target.value);
  };

  const handleSelectAllChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    handleSelectMany(listedFriends, e.target.checked);
  };

  const handleInviteFriendButtonClick = () => {
    if (selectedFriends.length === 0) return;

    openAlertDialog(t('invite-friend-to-server-confirm', { 0: selectedFriends.length, 1: server.name }), () => {
      const invitationLink = `${Env.get().WEBSITE_PUBLIC_URL}/join?serverDisplayId=${server.specialId || server.displayId}`;
      const formattedMessage = `<a href='${invitationLink}' type='invitation' customLink='true' >${invitationLink}</a>`;

      submitAndClose(() => {
        for (const { userId } of selectedFriends) {
          ipc.socket.send('sendDirectMessage', { targetId: userId, preset: { type: 'dm', content: formattedMessage } });
        }
      });
    });
  };

  return (
    <div className="popup-wrapper pt-[14px] pr-[16px] pl-[13px] bg-background">
      <div className="flex shrink-0 gap-[10px] h-[34px]">
        <div className="invite-search">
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
        <button type="button" className="invite-button" disabled={selectedFriends.length === 0} onClick={handleInviteFriendButtonClick}>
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
              onSelectMany={handleSelectMany}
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
      <div className="flex shrink-0 gap-[10px] items-center justify-between h-[30px] text-text-color-secondary">
        <label className="flex gap-[3px] items-center min-w-0">
          <input name="select-all" type="checkbox" checked={isAllSelected} disabled={!listedFriends.length} onChange={handleSelectAllChange} />
          <span className="truncate">{t('select-all')}</span>
        </label>
        <div className="shrink-0">{t('invite-total-for', { 0: selectedFriends.length })}</div>
      </div>
    </div>
  );
});

InviteFriendPopup.displayName = 'InviteFriendPopup';

export default InviteFriendPopup;
