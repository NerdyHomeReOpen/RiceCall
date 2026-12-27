import React from 'react';
import { useTranslation } from 'react-i18next';

import type * as Types from '@/types';

import { getChannelDisplayName } from '@/utils/language';

interface ChannelInfoPageProps {
  isVisible: boolean;
  channel: Types.MyChannel;
  isLobby: boolean;
  isReadOnly: boolean;
  onChannelChange: (update: Partial<Types.MyChannel>) => void;
}

const ChannelInfoPage: React.FC<ChannelInfoPageProps> = React.memo(({ isVisible, channel, isLobby, isReadOnly, onChannelChange }) => {
  const { t } = useTranslation();

  const handleChannelNameChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    onChannelChange({ name: e.target.value });
  };

  const handleUserLimitChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    onChannelChange({ userLimit: Math.max(0, Math.min(999, parseInt(e.target.value) || 0)) });
  };

  const handleVoiceModeChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    onChannelChange({ voiceMode: e.target.value as Types.Channel['voiceMode'] });
  };

  const handleQueueTimeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    onChannelChange({ queueSeconds: Math.max(10, Math.min(3600, parseInt(e.target.value) || 0)) });
  };

  const handleBitrateChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    onChannelChange({ bitrate: e.target.value === 'bitrate-64000' ? 64000 : 256000 });
  };

  return (
    <div className="popup-content" style={isVisible ? {} : { display: 'none' }}>
      <div className="col">
        <div className="row">
          <div className="input-box col">
            <div className="label">{t('channel-name')}</div>
            <input name="channel-name" type="text" value={getChannelDisplayName(channel, t)} maxLength={32} disabled={isLobby} onChange={handleChannelNameChange} readOnly={isReadOnly} />
          </div>
          <div className="input-box col">
            <div className="label">{t('user-limit')}</div>
            <input name="user-limit" type="number" value={channel.userLimit} min={0} max={999} disabled={isReadOnly || isLobby} onChange={handleUserLimitChange} readOnly={isReadOnly} />
          </div>
        </div>
        <div className="row">
          <div className="input-box col">
            <div className="label">{t('channel-mode')}</div>
            <div className="select-box">
              <select value={channel.voiceMode} onChange={handleVoiceModeChange} datatype={isReadOnly ? 'read-only' : ''}>
                <option value="free">{t('free-speech')}</option>
                <option value="admin">{t('admin-speech')}</option>
                <option value="queue">{t('queue-speech')}</option>
              </select>
            </div>
          </div>
          {channel.voiceMode === 'queue' && (
            <div className="input-box col">
              <div className="label">{t('queue-time')}</div>
              <input name="queue-time" type="number" value={channel.queueSeconds} min={10} max={3600} onChange={handleQueueTimeChange} readOnly={isReadOnly} />
            </div>
          )}
        </div>
      </div>
      <div className="w-full h-px my-[20px] bg-border" />
      <div className="col">
        <div className="label">{t('channel-audio-quality')}</div>
        <div className="col">
          <div>
            <div className="input-box row">
              <input name="bitrate-64000" type="radio" checked={channel.bitrate === 64000} onChange={handleBitrateChange} readOnly={isReadOnly} />
              <div className="label">{t('chat-mode')}</div>
            </div>
            <div className="hint-text">{t('chat-mode-description')}</div>
          </div>
          <div>
            <div className="input-box row">
              <input name="bitrate-256000" type="radio" checked={channel.bitrate === 256000} onChange={handleBitrateChange} readOnly={isReadOnly} />
              <div className="label">{t('entertainment-mode')}</div>
            </div>
            <div className="hint-text">{t('entertainment-mode-description')}</div>
          </div>
        </div>
      </div>
    </div>
  );
});

ChannelInfoPage.displayName = 'ChannelInfoPage';

export default ChannelInfoPage;
