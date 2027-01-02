import React from 'react';
import { useTranslation } from 'react-i18next';

import type * as Types from '@/types';

import { CHANNEL_MAX_USER_LIMIT, CHANNEL_NAME_MAX_LENGTH, CHANNEL_MAX_QUEUE_SECONDS, CHANNEL_MIN_QUEUE_SECONDS } from '@/shared/limits';

import NumberField from '@/components/ui/number-field';

import { getChannelDisplayName } from '@/utils/language';

interface ChannelInfoPageProps {
  isVisible: boolean;
  channel: Types.MyChannel | null;
  isLobby: boolean;
  isReadOnly: boolean;
  onChannelChange: (update: Partial<Types.MyChannel>) => void;
}

const ChannelInfoPage: React.FC<ChannelInfoPageProps> = React.memo(({ isVisible, channel, isLobby, isReadOnly, onChannelChange }) => {
  const { t } = useTranslation();

  const handleChannelNameChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    onChannelChange({ name: e.target.value });
  };

  const handleUserLimitChange = (userLimit: number) => {
    onChannelChange({ userLimit });
  };

  const handleVoiceModeChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    onChannelChange({ voiceMode: e.target.value as Types.Channel['voiceMode'] });
  };

  const handleQueueTimeChange = (queueSeconds: number) => {
    onChannelChange({ queueSeconds });
  };

  const handleChatModeSelect = () => {
    onChannelChange({ bitrate: 64000 });
  };

  const handleEntertainmentModeSelect = () => {
    onChannelChange({ bitrate: 256000 });
  };

  return (
    <div className="setting-page pt-[20px] pr-[15px] pl-[17px]" inert={!channel} style={isVisible ? {} : { display: 'none' }}>
      <div className="flex shrink-0 gap-[14px] items-end">
        <div className="flex shrink-0 flex-col w-[200px]">
          <div className="setting-label min-h-[23px]">{t('channel-name')}</div>
          <input
            name="channel-name"
            type="text"
            className="field h-[23px]"
            value={channel ? getChannelDisplayName(channel, t) : ''}
            maxLength={CHANNEL_NAME_MAX_LENGTH}
            disabled={isLobby}
            onChange={handleChannelNameChange}
            readOnly={isReadOnly}
          />
        </div>
        <div className="flex flex-1 flex-col min-w-0">
          <div className="setting-label min-h-[23px]">{t('user-limit')}</div>
          <NumberField
            name="user-limit"
            className="field w-[70px] h-[23px]"
            value={channel?.userLimit}
            min={0}
            max={CHANNEL_MAX_USER_LIMIT}
            isDisabled={isReadOnly || isLobby}
            isReadOnly={isReadOnly}
            onChange={handleUserLimitChange}
          />
        </div>
      </div>
      <div className="flex shrink-0 gap-[20px] items-end mt-[15px]">
        <div className="flex shrink-0 flex-col min-w-[150px]">
          <div className="setting-label min-h-[23px]">{t('channel-mode')}</div>
          <div className="select-box w-full">
            <select className="h-[24px]" value={channel?.voiceMode ?? ''} onChange={handleVoiceModeChange} datatype={isReadOnly ? 'read-only' : ''}>
              {/* Without it the browser would show the first mode as if it had been chosen. */}
              {!channel && <option value="" hidden />}
              <option value="free">{t('free-speech')}</option>
              <option value="admin">{t('admin-speech')}</option>
              <option value="queue">{t('queue-speech')}</option>
            </select>
          </div>
        </div>
        {channel?.voiceMode === 'queue' && (
          <div className="flex flex-1 flex-col min-w-0">
            <div className="setting-label min-h-[23px]">{t('queue-time')}</div>
            <NumberField
              name="queue-time"
              className="field w-[128px] h-[24px]"
              value={channel?.queueSeconds}
              min={CHANNEL_MIN_QUEUE_SECONDS}
              max={CHANNEL_MAX_QUEUE_SECONDS}
              isReadOnly={isReadOnly}
              onChange={handleQueueTimeChange}
            />
          </div>
        )}
      </div>
      <div className="shrink-0 w-[400px] max-w-full h-px mt-[23px] mb-[20px] bg-popup-box-border" />
      <div className="setting-label">{t('channel-audio-quality')}</div>
      <div className="setting-row">
        <input name="bitrate-64000" type="radio" checked={channel?.bitrate === 64000} onChange={handleChatModeSelect} readOnly={isReadOnly} />
        <div>{t('chat-mode')}</div>
      </div>
      <div className="setting-label mb-[20px] text-text-popup-hint">{t('chat-mode-description')}</div>
      <div className="setting-row">
        <input name="bitrate-256000" type="radio" checked={channel?.bitrate === 256000} onChange={handleEntertainmentModeSelect} readOnly={isReadOnly} />
        <div>{t('entertainment-mode')}</div>
      </div>
      <div className="setting-label text-text-popup-hint">{t('entertainment-mode-description')}</div>
    </div>
  );
});

ChannelInfoPage.displayName = 'ChannelInfoPage';

export default ChannelInfoPage;
