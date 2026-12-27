import React from 'react';
import { shallowEqual } from 'react-redux';
import { useTranslation } from 'react-i18next';

import type * as Types from '@/types';
import { Permission } from '@/types';

import * as Store from '@/store';

import { approveMemberApplication, openMemberApplicationSetting, openUserInfo, rejectMemberApplication } from '@/actions';

import { MEMBER_APPLICATION_MANAGEMENT_TABLE_FIELDS } from '@/constants';

import { useContextMenu } from '@/providers/ContextMenu';

import { useAppDispatch, useAppSelector } from '@/hooks/useStore';
import { useSortedList } from '@/hooks/useSortedList';

import SettingList from '@/components/ui/setting-list';

// Column keys of MEMBER_APPLICATION_MANAGEMENT_TABLE_FIELDS.
function getApplicationSortValue(application: Types.MemberApplication, field: string): unknown {
  switch (field) {
    case 'description':
      return application.description;
    case 'sentAt':
      return application.sentAt;
    default:
      return application.sender.name;
  }
}

function getApplicationSearchTexts(application: Types.MemberApplication) {
  return [application.sender.name, application.description];
}

interface ServerSettingApplicationRowProps {
  user: { userId: string };
  server: Pick<Types.Server, 'serverId'>;
  application: Types.MemberApplication;
  permissionLevel: Types.Permission;
  columnWidths: number[];
}

const ServerSettingApplicationRow: React.FC<ServerSettingApplicationRowProps> = React.memo(({ user, server, application, permissionLevel, columnWidths }) => {
  const { t } = useTranslation();
  const { showContextMenu } = useContextMenu();
  const dispatch = useAppDispatch();
  const selectedItemId = useAppSelector((state) => state.ui.selectedItemId, shallowEqual);
  const isSelf = application.sender.userId === user.userId;
  const isSelected = selectedItemId === `application-${application.sender.userId}`;

  const getContextMenuItems = () => [
    {
      id: 'view-profile',
      label: t('view-profile'),
      isShown: !isSelf,
      onClick: () => openUserInfo(application.sender.userId),
    },
    {
      id: 'accept-application',
      label: t('accept-application'),
      isShown: !isSelf && permissionLevel >= Permission.ServerAdmin,
      onClick: () => {
        approveMemberApplication(application.sender.userId, server.serverId);
      },
    },
    {
      id: 'deny-application',
      label: t('deny-application'),
      isShown: !isSelf && permissionLevel >= Permission.ServerAdmin,
      onClick: () => {
        rejectMemberApplication(application.sender.userId, server.serverId);
      },
    },
  ];

  const handleClick = () => {
    if (isSelected) dispatch(Store.setSelectedItemId(null));
    else dispatch(Store.setSelectedItemId(`application-${application.sender.userId}`));
  };

  const handleContextMenu = (e: React.MouseEvent<HTMLTableRowElement>) => {
    e.preventDefault();
    e.stopPropagation();
    const { clientX: x, clientY: y } = e;
    showContextMenu(x, y, 'right-bottom', getContextMenuItems());
  };

  return (
    <tr className={`${isSelected ? 'selected' : ''}`} onClick={handleClick} onContextMenu={handleContextMenu}>
      <td style={{ width: `${columnWidths[0]}px` }}>{application.sender.name}</td>
      <td style={{ width: `${columnWidths[1]}px` }}>{application.description}</td>
      <td style={{ width: `${columnWidths[2]}px` }}>{new Date(application.sentAt).toLocaleDateString()}</td>
    </tr>
  );
});

ServerSettingApplicationRow.displayName = 'ServerSettingApplicationRow';

interface MemberApplicationPageProps {
  isVisible: boolean;
  user: { userId: string };
  server: Pick<Types.Server, 'serverId'>;
  applications: Types.MemberApplication[];
  permissionLevel: Types.Permission;
}

const MemberApplicationPage: React.FC<MemberApplicationPageProps> = React.memo(({ isVisible, user, server, applications, permissionLevel }) => {
  const { t } = useTranslation();
  const list = useSortedList({ items: applications, defaultSortField: 'name', getSortValue: getApplicationSortValue, getSearchTexts: getApplicationSearchTexts });

  const handleApplySettingButtonClick = () => {
    openMemberApplicationSetting(user.userId, server.serverId);
  };

  return (
    <div className="popup-content" style={isVisible ? {} : { display: 'none' }}>
      <SettingList
        title={`${t('applicants')} (${applications.length})`}
        action={
          <div className="button" onClick={handleApplySettingButtonClick}>
            {t('apply-setting')}
          </div>
        }
        fields={MEMBER_APPLICATION_MANAGEMENT_TABLE_FIELDS}
        query={list.query}
        sortField={list.sortField}
        sortDirection={list.sortDirection}
        onQueryChange={list.onQueryChange}
        onSort={list.onSort}
      >
        {(columnWidths) =>
          list.items.map((application) => (
            <ServerSettingApplicationRow key={application.sender.userId} user={user} server={server} application={application} permissionLevel={permissionLevel} columnWidths={columnWidths} />
          ))
        }
      </SettingList>
    </div>
  );
});

MemberApplicationPage.displayName = 'MemberApplicationPage';

export default MemberApplicationPage;
