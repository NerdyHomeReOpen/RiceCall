import React, { useEffect, useState } from 'react';
import { shallowEqual } from 'react-redux';
import { useTranslation } from 'react-i18next';

import type * as Types from '@/types';

import { controlQueue, editChannel } from '@/actions';

import { VOICE_MODES } from '@/constants';

import { useAppSelector } from '@/hooks/useStore';

const VoiceModeMenu: React.FC = React.memo(() => {
  const { t } = useTranslation();
  const serverId = useAppSelector((state) => state.currentServer.data.serverId);

  const { channelId, voiceMode, forbidQueue } = useAppSelector(
    (state) => ({
      channelId: state.currentChannel.data.channelId,
      voiceMode: state.currentChannel.data.voiceMode,
      forbidQueue: state.currentChannel.data.forbidQueue,
    }),
    shallowEqual,
  );

  const isQueueControlled = useAppSelector((state) => state.queueMembers.data.some((q) => q.isQueueControlled));
  const [isSwitching, setIsSwitching] = useState<boolean>(false);
  const isQueueMode = voiceMode === 'queue';

  // Whatever the answer is, the channel has changed by then if it does.
  const handleVoiceModeChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setIsSwitching(true);
    await editChannel(serverId, channelId, { voiceMode: e.target.value as Types.Channel['voiceMode'] });
    setIsSwitching(false);
  };

  const handleForbidQueueClick = () => {
    editChannel(serverId, channelId, { forbidQueue: !forbidQueue });
  };

  const handleControlQueueClick = () => {
    controlQueue(serverId, channelId);
  };

  useEffect(() => {
    setIsSwitching(false);
  }, [channelId, voiceMode]);

  return (
    <div
      className="voice-mode-menu floating absolute bottom-[calc(100%+8px)] left-0 z-10000 w-max min-w-[210px] h-[136px] cursor-default bg-card-background outline outline-floating-border -outline-offset-1 rounded-[2px]"
      aria-busy={isSwitching}
    >
      <div className="flex flex-col gap-px px-px pt-[6px]" inert={isSwitching}>
        {VOICE_MODES.map(({ voiceMode: mode, translationKey }) => (
          <label
            key={mode}
            className={`flex items-center h-[26px] pr-[10px] whitespace-nowrap cursor-pointer hover:text-text-color-secondary hover:bg-voice-mode-selected ${mode === voiceMode ? 'text-text-color-secondary bg-voice-mode-selected' : 'text-floating-note'}`}
          >
            <input name="voice-mode" type="radio" value={mode} checked={mode === voiceMode} className="mr-[5px] bg-[url('/channel/icon_radiobox_styleview.png')]" onChange={handleVoiceModeChange} />
            {t(translationKey)}
          </label>
        ))}
        <div className={`flex gap-[5px] pr-[10px] pl-[24px] mt-[5px] ${isQueueMode ? '' : 'disabled'}`}>
          <button type="button" className="button min-w-0 h-[24px] px-[14px]" disabled={!isQueueMode} aria-pressed={forbidQueue} onClick={handleForbidQueueClick}>
            {t('forbid-queue')}
          </button>
          <button type="button" className="button min-w-0 h-[24px] px-[14px]" disabled={!isQueueMode} aria-pressed={isQueueControlled} onClick={handleControlQueueClick}>
            {t('control-queue')}
          </button>
        </div>
      </div>
      {isSwitching && (
        <div className="absolute inset-0 bg-card-background/60">
          <div className="absolute top-[5px] left-[140px] w-[16px] h-[16px] bg-[url('/loading_small.gif')]" />
        </div>
      )}
    </div>
  );
});

VoiceModeMenu.displayName = 'VoiceModeMenu';

export default VoiceModeMenu;
