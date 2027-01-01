import React, { useEffect } from 'react';
import { Trans, useTranslation } from 'react-i18next';

import type * as Types from '@/types';

import * as ipc from '@/main/ipc';

import { openApplyMember } from '@/actions';

import { usePopupSubmit } from '@/hooks/usePopupSubmit';

type MembersOnlyServerPopupProps = Types.PopupProps<'membersOnlyServer'>;

const MembersOnlyServerPopup: React.FC<MembersOnlyServerPopupProps> = React.memo(({ id, userId, serverId }) => {
  const { t } = useTranslation();
  const submitAndClose = usePopupSubmit(id);

  const handleApplyLinkClick = () => {
    submitAndClose(() => openApplyMember(userId, serverId));
  };

  const handleCloseButtonClick = () => {
    ipc.popup.close(id);
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') ipc.popup.close(id);
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [id]);

  return (
    <div className="popup-wrapper">
      <div className="popup-body">
        <div className="dialog-content">
          <div className="dialog-icon alert2" />
          <div className="flex-1 min-w-0 leading-[17px]">
            <div>{t('members-only-server-description')}</div>
            <div>
              <Trans
                t={t}
                i18nKey="members-only-server-apply-label"
                components={[
                  <button key="link" type="button" className="p-0 text-text-link underline bg-transparent border-none cursor-pointer hover:text-text-link-hover" onClick={handleApplyLinkClick} />,
                ]}
              />
            </div>
          </div>
        </div>
      </div>
      <div className="popup-footer">
        <div className="button" onClick={handleCloseButtonClick}>
          {t('close')}
        </div>
      </div>
    </div>
  );
});

MembersOnlyServerPopup.displayName = 'MembersOnlyServerPopup';

export default MembersOnlyServerPopup;
