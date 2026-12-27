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
  columnWidths: number[];
}

const ChannelSettingBlockedMemberRow: React.FC<ChannelSettingBlockedMemberRowProps> = React.memo(({ server, channel, member, columnWidths }) => {
  const { t } = useTranslation();
  const { showContextMenu } = useContextMenu();
  const dispatch = useAppDispatch();
  const selectedItemId = useAppSelector((state) => state.ui.selectedItemId, shallowEqual);
  const isSelected = selectedItemId === `blocked-${member.userId}`;
  const isBlockedPermanently = member.properties.channelBlockedUntil === -1;
  const { buildContextMenu } = useChannelSettingBlockedMemberContextMenu({ server, channel, member });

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
      <td style={{ width: `${columnWidths[0]}px` }}>{member.properties.nickname || member.name}</td>
      <td style={{ width: `${columnWidths[1]}px` }}>{isBlockedPermanently ? t('permanent') : `${t('until')} ${new Date(member.properties.channelBlockedUntil).toLocaleString()}`}</td>
    </tr>
  );
});

ChannelSettingBlockedMemberRow.displayName = 'ChannelSettingBlockedMemberRow';

interface BlacklistPageProps {
  isVisible: boolean;
  server: Pick<Types.Server, 'serverId'>;
  channel: Pick<Types.Channel, 'channelId'>;
  members: ChannelMemberRow[];
}

const BlacklistPage: React.FC<BlacklistPageProps> = React.memo(({ isVisible, server, channel, members }) => {
  const { t } = useTranslation();
  const list = useSortedList({ items: members, defaultSortField: 'name', getSortValue: getMemberSortValue, getSearchTexts: getMemberSearchTexts });

  return (
    <div className="popup-content" style={isVisible ? {} : { display: 'none' }}>
      <SettingList
        title={`${t('blacklist')} (${members.length})`}
        fields={BLOCK_MEMBER_MANAGEMENT_TABLE_FIELDS}
        query={list.query}
        sortField={list.sortField}
        sortDirection={list.sortDirection}
        onQueryChange={list.onQueryChange}
        onSort={list.onSort}
      >
        {(columnWidths) => list.items.map((member) => <ChannelSettingBlockedMemberRow key={member.userId} server={server} channel={channel} member={member} columnWidths={columnWidths} />)}
      </SettingList>
    </div>
  );
});

BlacklistPage.displayName = 'BlacklistPage';

export default BlacklistPage;
