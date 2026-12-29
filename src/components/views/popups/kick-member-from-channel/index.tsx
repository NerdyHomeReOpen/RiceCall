import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';

import * as ipc from '@/main/ipc';

import type * as Types from '@/types';

import { blockMemberFromChannel } from '@/actions';

import { KICK_TIME_FORMAT_OPTIONS, KICK_REASON_OPTIONS, KICK_REASON_OTHER_MAX_LENGTH } from '@/constants';

import { usePopupSubmit } from '@/hooks/usePopupSubmit';

type KickMemberFromChannelPopupProps = Types.PopupProps<'kickMemberFromChannel'>;

const KickMemberFromChannelPopup: React.FC<KickMemberFromChannelPopupProps> = React.memo(({ id, serverId, channel, member }) => {
  const { t } = useTranslation();
  const submitAndClose = usePopupSubmit(id);
  const [formatType, setFormatType] = useState<string>('hours');
  const [time, setTime] = useState<number>(1);
  const [reason, setReason] = useState<string>('');
  const [otherReason, setOtherReason] = useState<string>('');

  const getLengthOptions = () => {
    switch (formatType) {
      case 'seconds':
        return Array.from({ length: 60 }, (_, i) => i + 1);
      case 'minutes':
        return Array.from({ length: 60 }, (_, i) => i + 1);
      case 'hours':
        return Array.from({ length: 24 }, (_, i) => i + 1);
      case 'days':
        return Array.from({ length: 30 }, (_, i) => i + 1);
      case 'month':
        return Array.from({ length: 12 }, (_, i) => i + 1);
      case 'years':
        return Array.from({ length: 100 }, (_, i) => i + 1);
      default:
        return [];
    }
  };

  const getBlockTime = () => {
    switch (formatType) {
      case 'seconds':
        return 1000 * time;
      case 'minutes':
        return 1000 * 60 * time;
      case 'hours':
        return 1000 * 60 * 60 * time;
      case 'days':
        return 1000 * 60 * 60 * 24 * time;
      case 'month':
        return 1000 * 60 * 60 * 24 * 30 * time;
      case 'years':
        return 1000 * 60 * 60 * 24 * 30 * 12 * time;
      default:
        return 1000;
    }
  };

  const handleTimeChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    setTime(parseInt(e.target.value));
  };

  const handleFormatTypeChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    setFormatType(e.target.value);
  };

  const handleReasonChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    setReason(e.target.value);
  };

  const handleOtherReasonChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setOtherReason(e.target.value);
  };

  const handleConfirmButtonClick = () => {
    submitAndClose(() => blockMemberFromChannel(member.userId, serverId, channel.channelId, Date.now() + getBlockTime()));
  };

  const handleCloseButtonClick = () => {
    ipc.popup.close(id);
  };

  return (
    <div className="popup-wrapper">
      <div className="popup-body">
        {/* A question of several lines takes its room from the space above it, up to the one inside its own row. */}
        <div className="dialog-form gap-0 px-0 pt-0 before:h-[37px] before:min-h-0 before:-mb-[7px] before:content-['']">
          <div className="dialog-question gap-[4px]">
            <div className="dialog-icon alert" />
            <div className="label shrink min-w-0">{t('confirm-kick-user-from-channel', { '0': member.properties.nickname || member.name, '1': channel.name })}</div>
          </div>
          <div className="label ml-[154px] py-[3px]">{t('kick-time')}</div>
          <div className="flex gap-[5px] ml-[154px]">
            <div className="select-box">
              <select value={time} onChange={handleTimeChange}>
                {getLengthOptions().map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </select>
            </div>
            <div className="select-box">
              <select value={formatType} onChange={handleFormatTypeChange}>
                {KICK_TIME_FORMAT_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {t(option.translationKey)}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="label mt-[5px] ml-[154px] py-[3px]">{t('kick-reason')}</div>
          <div className="select-box ml-[154px]">
            <select value={reason} onChange={handleReasonChange}>
              {KICK_REASON_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {t(option.translationKey)}
                </option>
              ))}
            </select>
          </div>
          {reason === 'other' && (
            <input
              className="field self-center w-[250px] h-[22px] mt-[4px]"
              type="text"
              value={otherReason}
              placeholder={`${t('reason')}(${t('limit-text', { 0: KICK_REASON_OTHER_MAX_LENGTH.toString() })})`}
              maxLength={KICK_REASON_OTHER_MAX_LENGTH}
              onChange={handleOtherReasonChange}
            />
          )}
        </div>
      </div>
      <div className="popup-footer small h-[38px] pb-0">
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

KickMemberFromChannelPopup.displayName = 'KickMemberFromChannelPopup';

export default KickMemberFromChannelPopup;
