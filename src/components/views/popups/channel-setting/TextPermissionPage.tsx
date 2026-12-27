import React from 'react';
import { useTranslation } from 'react-i18next';

import type * as Types from '@/types';

import { GUEST_TEXT_GAP_MAX_SECONDS, GUEST_TEXT_WAIT_MAX_SECONDS, MEMBER_TEXT_MAX_LENGTH } from '@/shared/limits';

interface TextPermissionPageProps {
  isVisible: boolean;
  channel: Types.MyChannel;
  isReadOnly: boolean;
  onChannelChange: (update: Partial<Types.MyChannel>) => void;
}

const TextPermissionPage: React.FC<TextPermissionPageProps> = React.memo(({ isVisible, channel, isReadOnly, onChannelChange }) => {
  const { t } = useTranslation();

  const handleForbidTextChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    onChannelChange({ forbidText: e.target.checked });
  };

  const handleForbidGuestTextChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    onChannelChange({ forbidGuestText: e.target.checked });
  };

  const handleForbidGuestUrlChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    onChannelChange({ forbidGuestUrl: e.target.checked });
  };

  const handleGuestTextMaxLengthChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    onChannelChange({ guestTextMaxLength: Math.max(0, Math.min(MEMBER_TEXT_MAX_LENGTH, parseInt(e.target.value) || 0)) });
  };

  const handleGuestTextWaitTimeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    onChannelChange({ guestTextWaitSeconds: Math.max(0, Math.min(GUEST_TEXT_WAIT_MAX_SECONDS, parseInt(e.target.value) || 0)) });
  };

  const handleGuestTextGapTimeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    onChannelChange({ guestTextGapSeconds: Math.max(0, Math.min(GUEST_TEXT_GAP_MAX_SECONDS, parseInt(e.target.value) || 0)) });
  };

  return (
    <div className="popup-content" style={isVisible ? {} : { display: 'none' }}>
      <div className="col">
        <div className="label-header">
          <div className="label">{t('text-permission')}</div>
        </div>
        <div className="col">
          <div className="input-box row">
            <input name="forbid-text" type="checkbox" checked={channel.forbidText} onChange={handleForbidTextChange} readOnly={isReadOnly} />
            <div className="label">{t('forbid-only-admin-text-label')}</div>
          </div>
          <div className="input-box row">
            <input name="forbid-guest-text" type="checkbox" checked={channel.forbidGuestText} onChange={handleForbidGuestTextChange} readOnly={isReadOnly} />
            <div className="label">{t('forbid-guest-text-label')}</div>
          </div>
          <div className="input-box row">
            <input name="forbid-guest-url" type="checkbox" checked={channel.forbidGuestUrl} onChange={handleForbidGuestUrlChange} readOnly={isReadOnly} />
            <div className="label">{t('forbid-guest-url-label')}</div>
          </div>
          <div className="input-box row">
            <div className="label">
              {t('guest-text-max-length-label')}
              <input
                name="guest-text-max-length"
                type="number"
                value={channel.guestTextMaxLength}
                min={0}
                max={MEMBER_TEXT_MAX_LENGTH}
                onChange={handleGuestTextMaxLengthChange}
                className="w-[60px]"
                readOnly={isReadOnly}
              />
              {t('characters')}
            </div>
          </div>
          <div className="input-box row">
            <div className="label">
              {t('guest-text-wait-time-label')}
              <input
                name="guest-text-wait-time"
                type="number"
                value={channel.guestTextWaitSeconds}
                min={0}
                max={GUEST_TEXT_WAIT_MAX_SECONDS}
                onChange={handleGuestTextWaitTimeChange}
                className="w-[60px]"
                readOnly={isReadOnly}
              />
              {t('second')}
            </div>
          </div>
          <div className="input-box row">
            <div className="label">
              {t('guest-text-gap-time-label')}
              <input
                name="guest-text-gap-time"
                type="number"
                value={channel.guestTextGapSeconds}
                min={0}
                max={GUEST_TEXT_GAP_MAX_SECONDS}
                onChange={handleGuestTextGapTimeChange}
                className="w-[60px]"
                readOnly={isReadOnly}
              />
              {t('second')}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
});

TextPermissionPage.displayName = 'TextPermissionPage';

export default TextPermissionPage;
