import React, { useState } from 'react';
import { shallowEqual } from 'react-redux';
import { useTranslation } from 'react-i18next';

import type * as Types from '@/types';

import * as ipc from '@/main/ipc';

import { openCreateChannel, openEditChannelName, deleteChannel, editChannels } from '@/actions';

import { usePopupSubmit } from '@/hooks/usePopupSubmit';
import { useAppSelector } from '@/hooks/useStore';

import CategoryTab from './CategoryTab';
import ChannelTab from './ChannelTab';

type EditChannelOrderPopupProps = Types.PopupProps<'editChannelOrder'>;

const EditChannelOrderPopup: React.FC<EditChannelOrderPopupProps> = React.memo(({ id, serverId }) => {
  const { t } = useTranslation();
  const submitAndClose = usePopupSubmit(id);

  const user = useAppSelector(
    (state) => ({
      userId: state.user.data.userId,
    }),
    shallowEqual,
  );

  const savedChannels = useAppSelector((state) => state.channels.data, shallowEqual);
  const [selectedChannelId, setSelectedChannelId] = useState<string | null>(null);

  // The order that the user has given to the channels of a category, or to those without one, by the ID of the category.
  const [movedChannelIds, setMovedChannelIds] = useState<Record<string, string[]>>({});

  // The channels of a category as they stand now. One that has come since is below those that were moved.
  const getChannels = (categoryId: string | null): Types.MyChannel[] => {
    const channelIds = movedChannelIds[categoryId ?? ''] ?? [];
    const channels = savedChannels.filter((c) => !c.isLobby && c.categoryId === categoryId).sort((a, b) => a.order - b.order);
    const getPlace = (channel: Types.MyChannel) => (channelIds.includes(channel.channelId) ? channelIds.indexOf(channel.channelId) : channelIds.length);
    return channels.sort((a, b) => getPlace(a) - getPlace(b));
  };

  const topChannels = getChannels(null);

  const editedChannels = [topChannels, ...topChannels.map((c) => getChannels(c.channelId))].flatMap((channels) =>
    channels.flatMap(({ channelId, order }, index) => (order === index ? [] : [{ order: index, channelId }])),
  );

  const selectedChannel = savedChannels.find((c) => c.channelId === selectedChannelId && !c.isLobby) ?? null;
  const siblings = selectedChannel ? getChannels(selectedChannel.categoryId) : [];
  const currentIndex = siblings.findIndex((c) => c.channelId === selectedChannelId);
  const lastIndex = siblings.length - 1;
  const isSelected = !!selectedChannel;
  const canMoveUp = isSelected && currentIndex > 0;
  const canMoveDown = isSelected && currentIndex < lastIndex;
  const canAdd = !selectedChannel?.categoryId;
  const canSubmit = editedChannels.length > 0;

  const moveTo = (index: number) => {
    if (!selectedChannel) return;
    const channelIds = siblings.map((c) => c.channelId).filter((channelId) => channelId !== selectedChannel.channelId);
    channelIds.splice(index, 0, selectedChannel.channelId);
    setMovedChannelIds((prev) => ({ ...prev, [selectedChannel.categoryId ?? '']: channelIds }));
  };

  const handleAddChannelButtonClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    openCreateChannel(user.userId, serverId, selectedChannel?.channelId);
  };

  const handleChangeChannelNameButtonClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (selectedChannel) openEditChannelName(user.userId, serverId, selectedChannel.channelId);
  };

  const handleDeleteChannelButtonClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (selectedChannel) deleteChannel(serverId, selectedChannel.channelId, selectedChannel.name);
  };

  const handleMoveUpButtonClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (canMoveUp) moveTo(currentIndex - 1);
  };

  const handleMoveDownButtonClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (canMoveDown) moveTo(currentIndex + 1);
  };

  const handleTopButtonClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (canMoveUp) moveTo(0);
  };

  const handleBottomButtonClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (canMoveDown) moveTo(lastIndex);
  };

  const handleConfirmButtonClick = () => {
    if (!canSubmit) return;
    submitAndClose(() => editChannels(serverId, editedChannels));
  };

  const handleCloseButtonClick = () => {
    ipc.popup.close(id);
  };

  return (
    <div className="popup-wrapper">
      <div className="flex shrink-0 flex-wrap items-center min-h-[40px] py-[5px] pl-[6px] [border-image:url('/dialog_body_bg.png')_5_fill/5px]">
        <div
          className={`tool-button h-[30px] before:w-[16px] before:h-[16px] before:content-[''] before:bg-position-[0_0] before:bg-auto before:bg-no-repeat before:bg-[url('/channel/channel_add.png')] ${!canAdd ? 'disabled' : ''}`}
          onClick={handleAddChannelButtonClick}
        >
          {t('create')}
        </div>
        <div
          className={`tool-button h-[30px] before:w-[16px] before:h-[16px] before:content-[''] before:bg-position-[0_0] before:bg-auto before:bg-no-repeat before:bg-[url('/channel/channel_rename.png')] ${!isSelected ? 'disabled' : ''}`}
          onClick={handleChangeChannelNameButtonClick}
        >
          {t('change-name')}
        </div>
        <div
          className={`tool-button h-[30px] before:w-[16px] before:h-[16px] before:content-[''] before:bg-position-[0_0] before:bg-auto before:bg-no-repeat before:bg-[url('/channel/channel_delete.png')] ${!isSelected ? 'disabled' : ''}`}
          onClick={handleDeleteChannelButtonClick}
        >
          {t('delete')}
        </div>
        <div
          className={`tool-button h-[30px] before:w-[16px] before:h-[16px] before:content-[''] before:bg-position-[0_0] before:bg-auto before:bg-no-repeat before:bg-[url('/channel/channel_up.png')] ${!canMoveUp ? 'disabled' : ''}`}
          onClick={handleMoveUpButtonClick}
        >
          {t('move-up')}
        </div>
        <div
          className={`tool-button h-[30px] before:w-[16px] before:h-[16px] before:content-[''] before:bg-position-[0_0] before:bg-auto before:bg-no-repeat before:bg-[url('/channel/channel_down.png')] ${!canMoveDown ? 'disabled' : ''}`}
          onClick={handleMoveDownButtonClick}
        >
          {t('move-down')}
        </div>
        <div
          className={`tool-button h-[30px] before:w-[16px] before:h-[16px] before:content-[''] before:bg-position-[0_0] before:bg-auto before:bg-no-repeat before:bg-[url('/channel/channel_head.png')] ${!canMoveUp ? 'disabled' : ''}`}
          onClick={handleTopButtonClick}
        >
          {t('move-top')}
        </div>
        <div
          className={`tool-button h-[30px] before:w-[16px] before:h-[16px] before:content-[''] before:bg-position-[0_0] before:bg-auto before:bg-no-repeat before:bg-[url('/channel/channel_end.png')] ${!canMoveDown ? 'disabled' : ''}`}
          onClick={handleBottomButtonClick}
        >
          {t('move-bottom')}
        </div>
      </div>
      <div className="shrink-0 h-px bg-popup-box-border" />
      <div className="flex flex-1 min-h-0 bg-popup-page">
        <div className="flex flex-col justify-start w-full h-full overflow-y-auto">
          <div className="flex flex-col" onClick={(e) => e.stopPropagation()}>
            {topChannels.map((c, index) =>
              c.type === 'category' ? (
                <CategoryTab key={c.channelId} channels={getChannels(c.channelId)} category={c} order={index} selectedChannelId={selectedChannelId} onSelect={setSelectedChannelId} />
              ) : (
                <ChannelTab key={c.channelId} channel={c} order={index} selectedChannelId={selectedChannelId} onSelect={setSelectedChannelId} />
              ),
            )}
          </div>
        </div>
      </div>
      <div className="popup-footer small">
        <div className={`button ${!canSubmit ? 'disabled' : ''}`} onClick={handleConfirmButtonClick}>
          {t('confirm')}
        </div>
        <div className="button" onClick={handleCloseButtonClick}>
          {t('cancel')}
        </div>
      </div>
    </div>
  );
});

EditChannelOrderPopup.displayName = 'EditChannelOrderPopup';

export default EditChannelOrderPopup;
