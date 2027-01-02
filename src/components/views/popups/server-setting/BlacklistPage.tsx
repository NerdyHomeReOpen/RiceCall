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
    case 'serverBlockedUntil':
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
  effectivePermissionLevel: Types.Permission;
}

const ServerSettingBlockedMemberRow: React.FC<ServerSettingBlockedMemberRowProps> = React.memo(({ server, member, effectivePermissionLevel }) => {
  const { t } = useTranslation();
  const { showContextMenu } = useContextMenu();
  const dispatch = useAppDispatch();
  const selectedItemId = useAppSelector((state) => state.ui.selectedItemId, shallowEqual);
  const isSelected = selectedItemId === `blocked-${member.userId}`;
  const blockedUntilText = member.properties.serverBlockedUntil === -1 ? t('permanent') : t('until-date', { '0': new Date(member.properties.serverBlockedUntil).toLocaleString() });
  const { buildContextMenu } = useServerSettingBlockedMemberContextMenu({ server, member, effectivePermissionLevel });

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
      <td className="check">
        <input name="check-member" type="checkbox" checked={false} disabled readOnly />
      </td>
      <td data-tooltip={member.properties.nickname || member.name}>{member.properties.nickname || member.name}</td>
      <td data-tooltip={blockedUntilText}>{blockedUntilText}</td>
    </tr>
  );
});

ServerSettingBlockedMemberRow.displayName = 'ServerSettingBlockedMemberRow';

interface BlacklistPageProps {
  isVisible: boolean;
  server: Pick<Types.Server, 'serverId'>;
  members: Types.Member[] | null;
  effectivePermissionLevel: Types.Permission;
}

const BlacklistPage: React.FC<BlacklistPageProps> = React.memo(({ isVisible, server, members, effectivePermissionLevel }) => {
  const { t } = useTranslation();
  const list = useSortedList({ items: members, defaultSortField: 'name', getSortValue: getMemberSortValue, getSearchTexts: getMemberSearchTexts });

  return (
    <div className="setting-page p-0" style={isVisible ? {} : { display: 'none' }}>
      <div className="popup-tabs shrink-0 h-[29px]">
        <div className="popup-tab min-w-[120px]" aria-selected="true">
          {t('block-permanent')}
        </div>
        <div className="popup-tab disabled min-w-[120px]">{t('block-ip')}</div>
      </div>
      <div className="flex flex-1 flex-col min-h-0 pt-[10px] pr-[16px] pb-[7px] pl-[17px]">
        <div className="disabled flex shrink-0 gap-[10px] items-center">
          <input name="block-account" type="text" className="field flex-1 min-w-0 h-[24px]" value="" disabled readOnly />
          <div className="button disabled w-[44px] min-w-[44px] h-[24px] px-0">
            <div className="w-[16px] h-[16px] bg-[url('/block_icon.png')]" />
          </div>
        </div>
        <div className="shrink-0 h-px mt-[6px] mb-[7px] bg-setting-table-line" />
        <SettingList
          footerAction={<div className="button disabled min-w-[70px] h-[22px] px-[5px]">{t('batch-delete')}</div>}
          hasCheckColumn
          fields={BLOCK_MEMBER_MANAGEMENT_TABLE_FIELDS}
          query={list.query}
          sortField={list.sortField}
          sortDirection={list.sortDirection}
          onQueryChange={list.onQueryChange}
          onSort={list.onSort}
        >
          {list.items.map((member) => (
            <ServerSettingBlockedMemberRow key={member.userId} server={server} member={member} effectivePermissionLevel={effectivePermissionLevel} />
          ))}
        </SettingList>
      </div>
    </div>
  );
});

BlacklistPage.displayName = 'BlacklistPage';

export default BlacklistPage;
