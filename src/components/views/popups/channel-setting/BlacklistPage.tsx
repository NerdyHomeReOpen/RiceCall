import React from 'react';
import { shallowEqual } from 'react-redux';
import { useTranslation } from 'react-i18next';

import type * as Types from '@/types';

import * as Store from '@/store';

import { BLOCK_MEMBER_MANAGEMENT_TABLE_FIELDS } from '@/constants';

import { useContextMenu } from '@/providers/ContextMenu';

import { useAppDispatch, useAppSelector } from '@/hooks/useStore';
import { useSortedList } from '@/hooks/useSortedList';
import { useChannelSettingBlockedMemberContextMenu } from '@/hooks/context-menus/useChannelSettingBlockedMemberContextMenu';

import SettingList from '@/components/ui/setting-list';

import { getCountedTitle } from '@/utils/language';

type ChannelMemberRow = Types.Member<Types.ServerMember & Types.ChannelMember>;

// Column keys of BLOCK_MEMBER_MANAGEMENT_TABLE_FIELDS; the channel member list carries the channel-level block.
function getMemberSortValue(member: ChannelMemberRow, field: string): unknown {
  switch (field) {
    case 'blockedUntil':
      return member.properties.channelBlockedUntil;
    default:
      return member.name;
  }
}

function getMemberSearchTexts(member: ChannelMemberRow) {
  return [member.properties.nickname, member.name];
}

interface ChannelSettingBlockedMemberRowProps {
  server: Pick<Types.Server, 'serverId'>;
  channel: Pick<Types.Channel, 'channelId'>;
  member: ChannelMemberRow;
  permissionLevel: Types.Permission;
}

const ChannelSettingBlockedMemberRow: React.FC<ChannelSettingBlockedMemberRowProps> = React.memo(({ server, channel, member, permissionLevel }) => {
  const { t } = useTranslation();
  const { showContextMenu } = useContextMenu();
  const dispatch = useAppDispatch();
  const selectedItemId = useAppSelector((state) => state.ui.selectedItemId, shallowEqual);
  const isSelected = selectedItemId === `blocked-${member.userId}`;
  const blockedUntilText = member.properties.channelBlockedUntil === -1 ? t('permanent') : t('until-date', { '0': new Date(member.properties.channelBlockedUntil).toLocaleString() });
  const { buildContextMenu } = useChannelSettingBlockedMemberContextMenu({ server, channel, member, permissionLevel });

  const handleClick = () => {
    if (isSelected) dispatch(Store.setSelectedItemId(null));
    else dispatch(Store.setSelectedItemId(`blocked-${member.userId}`));
  };

  const handleContextMenu = (e: React.MouseEvent<HTMLTableRowElement>) => {
    e.preventDefault();
    e.stopPropagation();
    const { clientX: x, clientY: y } = e;
    showContextMenu(x, y, 'right-bottom', buildContextMenu());
  };

  return (
    <tr className={`${isSelected ? 'selected' : ''}`} onClick={handleClick} onContextMenu={handleContextMenu}>
      <td data-tooltip={member.properties.nickname || member.name}>{member.properties.nickname || member.name}</td>
      <td data-tooltip={blockedUntilText}>{blockedUntilText}</td>
    </tr>
  );
});

ChannelSettingBlockedMemberRow.displayName = 'ChannelSettingBlockedMemberRow';

interface BlacklistPageProps {
  isVisible: boolean;
  server: Pick<Types.Server, 'serverId'>;
  channel: Pick<Types.Channel, 'channelId'>;
  members: ChannelMemberRow[] | null;
  permissionLevel: Types.Permission;
}

const BlacklistPage: React.FC<BlacklistPageProps> = React.memo(({ isVisible, server, channel, members, permissionLevel }) => {
  const { t } = useTranslation();
  const list = useSortedList({ items: members, defaultSortField: 'name', getSortValue: getMemberSortValue, getSearchTexts: getMemberSearchTexts });

  return (
    <div className="setting-page pt-[10px] pr-[16px] pb-[7px] pl-[17px]" style={isVisible ? {} : { display: 'none' }}>
      <SettingList
        title={getCountedTitle(t('blacklist'), members)}
        fields={BLOCK_MEMBER_MANAGEMENT_TABLE_FIELDS}
        query={list.query}
        sortField={list.sortField}
        sortDirection={list.sortDirection}
        onQueryChange={list.onQueryChange}
        onSort={list.onSort}
      >
        {list.items.map((member) => (
          <ChannelSettingBlockedMemberRow key={member.userId} server={server} channel={channel} member={member} permissionLevel={permissionLevel} />
        ))}
      </SettingList>
    </div>
  );
});

BlacklistPage.displayName = 'BlacklistPage';

export default BlacklistPage;
