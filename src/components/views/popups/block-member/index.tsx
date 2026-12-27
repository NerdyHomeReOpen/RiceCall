import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';

import type * as Types from '@/types';

import * as ipc from '@/main/ipc';

import { blockMemberFromServer } from '@/actions';

import { usePopupSubmit } from '@/hooks/usePopupSubmit';

type BlockMemberPopupProps = Types.PopupProps<'blockMember'>;

const BlockMemberPopup: React.FC<BlockMemberPopupProps> = React.memo(({ id, serverId, member }) => {
  const { t } = useTranslation();
  const submitAndClose = usePopupSubmit(id);
  const [blockType, setBlockType] = useState<'block-permanent' | 'block-ip'>('block-permanent');

  const handleBlockTypePermanentSelect = () => {
    setBlockType('block-permanent');
  };

  const handleBlockTypeIpSelect = () => {
    setBlockType('block-ip');
  };

  const handleConfirmButtonClick = () => {
    submitAndClose(() => blockMemberFromServer(member.userId, serverId, -1));
  };

  const handleCloseButtonClick = () => {
    ipc.popup.close(id);
  };

  return (
    <div className="popup-wrapper">
      <div className="popup-body">
        <div className="dialog-form gap-0 justify-center-safe px-0 pt-0">
          <div className="dialog-question gap-[13px]">
            <div className="dialog-icon alert" />
            <div className="label shrink min-w-0">{t('confirm-block-user', { '0': member.properties.nickname || member.name })}</div>
          </div>
          <div className="label ml-[144px] py-[3px]">{t('block-type')}</div>
          <div className="flex items-center w-fit min-w-[120px] h-[22px] ml-[144px]">
            <input name="block-type" type="radio" checked={blockType === 'block-permanent'} onChange={handleBlockTypePermanentSelect} />
            <div className="label">{t('block-permanent')}</div>
          </div>
          <div className="flex items-center w-fit min-w-[120px] h-[22px] ml-[144px] disabled">
            <input name="block-type" type="radio" checked={blockType === 'block-ip'} onChange={handleBlockTypeIpSelect} />
            <div className="label">{t('block-ip')}</div>
          </div>
        </div>
      </div>
      <div className="popup-footer small pb-0">
        <div className="button" onClick={handleConfirmButtonClick}>
          {t('confirm')}
        </div>
        <div className="button" onClick={handleCloseButtonClick}>
          {t('cancel')}
        </div>
      </div>
    </div>
  );
});

BlockMemberPopup.displayName = 'BlockMemberPopup';

export default BlockMemberPopup;
