import React, { useMemo } from 'react';
import { shallowEqual } from 'react-redux';
import { useTranslation } from 'react-i18next';

import { Permission } from '@/types';

import { useAppSelector } from '@/hooks/useStore';

import ServerList from './ServerList';

const HomePagePersonalExclusive: React.FC = React.memo(() => {
  const { t } = useTranslation();
  const servers = useAppSelector((state) => state.servers.data, shallowEqual);
  const recentServers = useMemo(() => servers.filter((s) => s.properties.isRecent).sort((a, b) => b.properties.lastConnectedAt - a.properties.lastConnectedAt), [servers]);
  const favoriteServers = useMemo(() => servers.filter((s) => s.properties.isFavorite), [servers]);
  const ownedServers = useMemo(() => servers.filter((s) => s.properties.serverPermissionLevel > Permission.Guest), [servers]);

  return (
    <>
      <ServerList title={t('recent-servers')} servers={recentServers} isRecentList />
      <ServerList title={t('my-servers')} servers={ownedServers} />
      <ServerList title={t('favorited-servers')} servers={favoriteServers} />
    </>
  );
});

HomePagePersonalExclusive.displayName = 'HomePagePersonalExclusive';

export default HomePagePersonalExclusive;
