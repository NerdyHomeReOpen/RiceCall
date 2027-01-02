import React from 'react';
import { shallowEqual } from 'react-redux';
import { useTranslation } from 'react-i18next';

import type * as Types from '@/types';

import * as Store from '@/store';

import { MEMBER_MANAGEMENT_TABLE_FIELDS } from '@/constants';

import { useContextMenu } from '@/providers/ContextMenu';

import { useAppDispatch, useAppSelector } from '@/hooks/useStore';
import { useSortedList } from '@/hooks/useSortedList';
import { useServerSettingMemberContextMenu } from '@/hooks/context-menus/useServerSettingMemberContextMenu';

import SettingList from '@/components/ui/setting-list';

import { getCountedTitle, getPermissionText } from '@/utils/language';

// Column keys of MEMBER_MANAGEMENT_TABLE_FIELDS; the server member list carries the server-level permission.
function getMemberSortValue(member: Types.Member, field: string): unknown {
  switch (field) {
    case 'permission':
      return member.properties.serverPermissionLevel;
    case 'contribution':
      return member.properties.contribution;
    case 'joinedAt':
      return member.properties.joinedAt;
    default:
      return member.name;
  }
}

function getMemberSearchTexts(member: Types.Member) {
  return [member.properties.nickname, member.name];
}

interface ServerSettingMemberRowProps {
  user: { userId: string };
  server: Pick<Types.Server, 'serverId'>;
  member: Types.Member;
  effectivePermissionLevel: Types.Permission;
}

const ServerSettingMemberRow: React.FC<ServerSettingMemberRowProps> = React.memo(({ user, server, member, effectivePermissionLevel }) => {
  // getPermissionText does not draw this again in another language by itself.
  useTranslation();

  const { showContextMenu } = useContextMenu();
  const dispatch = useAppDispatch();
  const selectedItemId = useAppSelector((state) => state.ui.selectedItemId, shallowEqual);
  const isSelected = selectedItemId === `member-${member.userId}`;
  const { buildContextMenu } = useServerSettingMemberContextMenu({ user, server, member, effectivePermissionLevel });

  const handleClick = () => {
    if (isSelected) dispatch(Store.setSelectedItemId(null));
    else dispatch(Store.setSelectedItemId(`member-${member.userId}`));
  };

  const handleContextMenu = (e: React.MouseEvent<HTMLTableRowElement>) => {
    e.preventDefault();
    e.stopPropagation();
    const { clientX: x, clientY: y } = e;
    showContextMenu(x, y, 'right-bottom', buildContextMenu());
  };

  return (
    <tr className={`${isSelected ? 'selected' : ''}`} onClick={handleClick} onContextMenu={handleContextMenu}>
      <td data-tooltip={member.properties.nickname || member.name}>
        <div className={`member ${member.properties.nickname ? 'highlight' : ''}`}>
          <div className={`permission-${member.gender} permission-lv-${member.properties.serverPermissionLevel}`} />
          <div className="min-w-0 truncate">{member.properties.nickname || member.name}</div>
        </div>
      </td>
      <td data-tooltip={getPermissionText(member.properties.serverPermissionLevel)}>{getPermissionText(member.properties.serverPermissionLevel)}</td>
      <td>{member.properties.contribution}</td>
      <td>{new Date(member.properties.joinedAt).toLocaleDateString()}</td>
    </tr>
  );
});

ServerSettingMemberRow.displayName = 'ServerSettingMemberRow';

interface MemberManagementPageProps {
  isVisible: boolean;
  user: { userId: string };
  server: Pick<Types.Server, 'serverId'>;
  members: Types.Member[] | null;
  effectivePermissionLevel: Types.Permission;
}

const MemberManagementPage: React.FC<MemberManagementPageProps> = React.memo(({ isVisible, user, server, members, effectivePermissionLevel }) => {
  const { t } = useTranslation();
  const list = useSortedList({ items: members, defaultSortField: 'permission', getSortValue: getMemberSortValue, getSearchTexts: getMemberSearchTexts });

  return (
    <div className="setting-page pt-[10px] pr-[16px] pb-[7px] pl-[17px]" style={isVisible ? {} : { display: 'none' }}>
      <SettingList
        title={getCountedTitle(t('member'), members)}
        fields={MEMBER_MANAGEMENT_TABLE_FIELDS}
        query={list.query}
        sortField={list.sortField}
        sortDirection={list.sortDirection}
        onQueryChange={list.onQueryChange}
        onSort={list.onSort}
      >
        {list.items.map((member) => (
          <ServerSettingMemberRow key={member.userId} user={user} server={server} member={member} effectivePermissionLevel={effectivePermissionLevel} />
        ))}
      </SettingList>
    </div>
  );
});

MemberManagementPage.displayName = 'MemberManagementPage';

export default MemberManagementPage;
