import React from 'react';
import { shallowEqual } from 'react-redux';
import { useTranslation } from 'react-i18next';

import type * as Types from '@/types';

import * as Store from '@/store';

import { BLOCK_MEMBER_MANAGEMENT_TABLE_FIELDS } from '@/constants';

import { useContextMenu } from '@/providers/ContextMenu';

import { useAppDispatch, useAppSelector } from '@/hooks/useStore';
import { useSortedList } from '@/hooks/useSortedList';
import { useServerSettingBlockedMemberContextMenu } from '@/hooks/context-menus/useServerSettingBlockedMemberContextMenu';

import SettingList from '@/components/ui/setting-list';

// Column keys of BLOCK_MEMBER_MANAGEMENT_TABLE_FIELDS; the server member list carries the server-level block.
function getMemberSortValue(member: Types.Member, field: string): unknown {
  switch (field) {
    case 'blockedUntil':
      return member.properties.serverBlockedUntil;
    default:
      return member.name;
  }
}

function getMemberSearchTexts(member: Types.Member) {
  return [member.properties.nickname, member.name];
}

interface ServerSettingBlockedMemberRowProps {
  server: Pick<Types.Server, 'serverId'>;
  member: Types.Member;
  columnWidths: number[];
}

const ServerSettingBlockedMemberRow: React.FC<ServerSettingBlockedMemberRowProps> = React.memo(({ server, member, columnWidths }) => {
  const { t } = useTranslation();
  const { showContextMenu } = useContextMenu();
  const dispatch = useAppDispatch();
  const selectedItemId = useAppSelector((state) => state.ui.selectedItemId, shallowEqual);
  const isSelected = selectedItemId === `blocked-${member.userId}`;
  const { buildContextMenu } = useServerSettingBlockedMemberContextMenu({ server, member });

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
      <td style={{ width: `${columnWidths[1]}px` }}>
        {member.properties.serverBlockedUntil === -1 ? t('permanent') : `${t('until')} ${new Date(member.properties.serverBlockedUntil).toLocaleString()}`}
      </td>
    </tr>
  );
});

ServerSettingBlockedMemberRow.displayName = 'ServerSettingBlockedMemberRow';

interface BlacklistPageProps {
  isVisible: boolean;
  server: Pick<Types.Server, 'serverId'>;
  members: Types.Member[];
}

const BlacklistPage: React.FC<BlacklistPageProps> = React.memo(({ isVisible, server, members }) => {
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
        {(columnWidths) => list.items.map((member) => <ServerSettingBlockedMemberRow key={member.userId} server={server} member={member} columnWidths={columnWidths} />)}
      </SettingList>
    </div>
  );
});

BlacklistPage.displayName = 'BlacklistPage';

export default BlacklistPage;
