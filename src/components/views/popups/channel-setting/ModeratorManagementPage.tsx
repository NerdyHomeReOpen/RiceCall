import React from 'react';
import { shallowEqual } from 'react-redux';
import { useTranslation } from 'react-i18next';

import type * as Types from '@/types';

import * as Store from '@/store';

import { MEMBER_MANAGEMENT_TABLE_FIELDS } from '@/constants';

import { useContextMenu } from '@/providers/ContextMenu';

import { useAppDispatch, useAppSelector } from '@/hooks/useStore';
import { useSortedList } from '@/hooks/useSortedList';
import { useChannelSettingModeratorContextMenu } from '@/hooks/context-menus/useChannelSettingModeratorContextMenu';

import SettingList from '@/components/ui/setting-list';

import { getPermissionText } from '@/utils/language';

type ChannelMemberRow = Types.Member<Types.ServerMember & Types.ChannelMember>;

// Column keys of MEMBER_MANAGEMENT_TABLE_FIELDS; the channel member list carries the channel-level permission.
function getMemberSortValue(member: ChannelMemberRow, field: string): unknown {
  switch (field) {
    case 'permission':
      return member.properties.channelPermissionLevel;
    case 'contribution':
      return member.properties.contribution;
    case 'joinedAt':
      return member.properties.joinedAt;
    default:
      return member.name;
  }
}

function getMemberSearchTexts(member: ChannelMemberRow) {
  return [member.properties.nickname, member.name];
}

interface ChannelSettingModeratorRowProps {
  user: { userId: string };
  server: Pick<Types.Server, 'serverId'>;
  channel: Pick<Types.Channel, 'channelId' | 'categoryId'>;
  moderator: ChannelMemberRow;
  permissionLevel: Types.Permission;
  columnWidths: number[];
}

const ChannelSettingModeratorRow: React.FC<ChannelSettingModeratorRowProps> = React.memo(({ user, server, channel, moderator, permissionLevel, columnWidths }) => {
  const { showContextMenu } = useContextMenu();
  const dispatch = useAppDispatch();
  const selectedItemId = useAppSelector((state) => state.ui.selectedItemId, shallowEqual);
  const isSelected = selectedItemId === `member-${moderator.userId}`;
  const { buildContextMenu } = useChannelSettingModeratorContextMenu({ user, server, channel, moderator, permissionLevel });

  const handleClick = () => {
    if (isSelected) dispatch(Store.setSelectedItemId(null));
    else dispatch(Store.setSelectedItemId(`member-${moderator.userId}`));
  };

  const handleContextMenu = (e: React.MouseEvent<HTMLTableRowElement>) => {
    e.preventDefault();
    e.stopPropagation();
    const { clientX: x, clientY: y } = e;
    showContextMenu(x, y, 'right-bottom', buildContextMenu());
  };

  return (
    <tr className={`${isSelected ? 'selected' : ''}`} onClick={handleClick} onContextMenu={handleContextMenu}>
      <td style={{ width: `${columnWidths[0]}px` }}>
        <div className={`permission-${moderator.gender} permission-lv-${moderator.properties.channelPermissionLevel}`} />
        <div className={`name ${moderator.properties.nickname ? 'highlight' : ''}`}>{moderator.properties.nickname || moderator.name}</div>
      </td>
      <td style={{ width: `${columnWidths[1]}px` }}>{getPermissionText(moderator.properties.channelPermissionLevel)}</td>
      <td style={{ width: `${columnWidths[2]}px` }}>{moderator.properties.contribution}</td>
      <td style={{ width: `${columnWidths[3]}px` }}>{new Date(moderator.properties.joinedAt).toLocaleDateString()}</td>
    </tr>
  );
});

ChannelSettingModeratorRow.displayName = 'ChannelSettingModeratorRow';

interface ModeratorManagementPageProps {
  isVisible: boolean;
  user: { userId: string };
  server: Pick<Types.Server, 'serverId'>;
  channel: Pick<Types.Channel, 'channelId' | 'categoryId'>;
  moderators: ChannelMemberRow[];
  permissionLevel: Types.Permission;
}

const ModeratorManagementPage: React.FC<ModeratorManagementPageProps> = React.memo(({ isVisible, user, server, channel, moderators, permissionLevel }) => {
  const { t } = useTranslation();
  const list = useSortedList({ items: moderators, defaultSortField: 'permission', getSortValue: getMemberSortValue, getSearchTexts: getMemberSearchTexts });

  return (
    <div className="popup-content" style={isVisible ? {} : { display: 'none' }}>
      <SettingList
        title={`${t('channel-management')} (${moderators.length})`}
        fields={MEMBER_MANAGEMENT_TABLE_FIELDS}
        query={list.query}
        sortField={list.sortField}
        sortDirection={list.sortDirection}
        onQueryChange={list.onQueryChange}
        onSort={list.onSort}
      >
        {(columnWidths) =>
          list.items.map((moderator) => (
            <ChannelSettingModeratorRow key={moderator.userId} user={user} server={server} channel={channel} moderator={moderator} permissionLevel={permissionLevel} columnWidths={columnWidths} />
          ))
        }
      </SettingList>
    </div>
  );
});

ModeratorManagementPage.displayName = 'ModeratorManagementPage';

export default ModeratorManagementPage;
