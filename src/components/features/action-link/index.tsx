import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';

import * as ipc from '@/main/ipc';

import { selectServerByDisplayId } from '@/actions';

import { findServerByDisplayId } from '@/utils/find-server';
import { splitAtElement } from '@/utils/language';

interface ActionLinkProps {
  href: string;
}

const ActionLink: React.FC<ActionLinkProps> = React.memo(({ href }) => {
  const { t } = useTranslation();
  const [serverName, setServerName] = useState<string>('');
  const displayId = new URL(href).searchParams.get('serverDisplayId') || '';
  const [textBeforeName, textAfterName] = splitAtElement(t('server-invitation-text'));

  const handleLinkClick = () => {
    void selectServerByDisplayId(displayId);
  };

  useEffect(() => {
    if (!displayId) return;

    ipc.api.searchServer({ query: displayId }).then((result) => {
      if (result.ok) setServerName(findServerByDisplayId(result.data, displayId)?.name ?? '');
    });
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
        <bdi className="text-text-link">{serverName}</bdi>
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
