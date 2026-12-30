import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';

import type * as Types from '@/types';

import * as ipc from '@/main/ipc';

import { getDefaultServer } from '@/utils/default';
import { splitAtElement } from '@/utils/language';

interface ActionLinkProps {
  href: string;
}

const ActionLink: React.FC<ActionLinkProps> = React.memo(({ href }) => {
  const { t } = useTranslation();
  const [server, setServer] = useState<Types.Server>(getDefaultServer());
  const displayId = new URL(href).searchParams.get('serverDisplayId') || '';
  const [textBeforeName, textAfterName] = splitAtElement(t('server-invitation-text'));

  const handleLinkClick = () => {
    ipc.server.select({ serverDisplayId: displayId, serverId: server.serverId, sentAt: Date.now() });
  };

  useEffect(() => {
    if (!displayId) return;

    const refresh = async () => {
      ipc.api.searchServer({ query: displayId }).then((result) => {
        if (result.ok) setServer(result.data[0] ?? getDefaultServer());
      });
    };

    refresh();
  }, [displayId]);

  if (!displayId) return <span>{href}</span>;

  return (
    <span className="relative flex flex-col p-[5px] bg-background border border-border rounded-[10px] shadow-card">
      <span className="flex flex-row items-center justify-start">
        <span className="w-[15px] h-[15px] bg-[url('/im/invitenotify.png')] bg-no-repeat bg-center bg-contain" />
        <span className="ml-[5px] text-[14px] text-text-color-quinary">{t('join-server-invitation')}</span>
      </span>
      <span dir="auto" className="px-[25px] py-[10px]">
        {textBeforeName}
        <bdi className="text-text-link">{server.name}</bdi>
        {textAfterName}{' '}
        <span className="font-bold text-text-link cursor-pointer hover:text-text-link-hover" onClick={handleLinkClick}>
          {t('join-server')}
        </span>
      </span>
    </span>
  );
});

ActionLink.displayName = 'ActionLink';

export default ActionLink;
