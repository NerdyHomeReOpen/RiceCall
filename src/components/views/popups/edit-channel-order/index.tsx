import React, { useState, useRef, useMemo } from 'react';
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

  const channelsData = useAppSelector((state) => state.channels.data.filter((c) => !c.isLobby));

  const channelOrderMapRef = useRef<Record<string, number>>(
    channelsData.reduce(
      (orderMap, channel) => {
        orderMap[channel.channelId] = channel.order;
        return orderMap;
      },
      {} as Record<string, number>,
    ),
  );

  const [channels, setChannels] = useState<Types.MyChannel[]>(channelsData);
  const [selectedChannel, setSelectedChannel] = useState<Types.MyChannel | null>(null);
  const [categoryChildren, setCategoryChildren] = useState<Types.MyChannel[]>([]);

  const editedChannels = useMemo(() => {
    return channels
      .filter((channel) => !channel.categoryId && !channel.isLobby)
      .sort((a, b) => a.order - b.order)
      .reduce(
        (updates, channel, index) => {
          if (channel.order !== index || channel.order !== channelOrderMapRef.current[channel.channelId]) {
            updates.push({ order: index, channelId: channel.channelId });
          }

          channels
            .filter((subChannel) => subChannel.categoryId === channel.channelId)
            .sort((a, b) => a.order - b.order)
            .forEach((subChannel, subIndex) => {
              if (subChannel.order !== subIndex || subChannel.order !== channelOrderMapRef.current[subChannel.channelId]) {
                updates.push({ order: subIndex, channelId: subChannel.channelId });
              }
            });

          return updates;
        },
        [] as { order: number; channelId: string }[],
      );
  }, [channels]);

  const sortedChannels = channels.filter((c) => c.categoryId === null && !c.isLobby).sort((a, b) => a.order - b.order);
  const currentIndex = categoryChildren.findIndex((c) => c.channelId === selectedChannel?.channelId);
  const firstChannel = categoryChildren[0];
  const lastChannel = categoryChildren[categoryChildren.length - 1];
  const isSelected = !!selectedChannel;
  const isFirst = firstChannel?.channelId === selectedChannel?.channelId;
  const isLast = lastChannel?.channelId === selectedChannel?.channelId;
  const canRename = isSelected && !selectedChannel?.isLobby;
  const canDelete = isSelected && !selectedChannel?.isLobby;
  const canMoveUp = isSelected && !isFirst && !selectedChannel?.isLobby && currentIndex > 0;
  const canMoveDown = isSelected && !isLast && !selectedChannel?.isLobby && currentIndex < categoryChildren.length - 1;
  const canTop = isSelected && !isFirst && !selectedChannel?.isLobby;
  const canBottom = isSelected && !isLast && !selectedChannel?.isLobby;
  const canAdd = !selectedChannel?.isLobby && !selectedChannel?.categoryId;
  const canSubmit = editedChannels.length > 0;

  const changeOrder = (currentIndex: number, targetIndex: number) => {
    if (currentIndex === targetIndex) return;
    if (currentIndex < 0 || currentIndex > categoryChildren.length - 1) return;
    if (targetIndex < 0 || targetIndex > categoryChildren.length - 1) return;
    const newChannels = [...channels];
    const newCategoryChildren = categoryChildren.map((c) => ({ ...c }));

    if (currentIndex < targetIndex) {
      for (let i = currentIndex; i < targetIndex; i++) {
        const temp = newCategoryChildren[currentIndex].order;
        newCategoryChildren[currentIndex].order = newCategoryChildren[i + 1].order;
        newCategoryChildren[i + 1].order = temp;
      }
    } else {
      for (let i = currentIndex; i > targetIndex; i--) {
        const temp = newCategoryChildren[currentIndex].order;
        newCategoryChildren[currentIndex].order = newCategoryChildren[i - 1].order;
        newCategoryChildren[i - 1].order = temp;
      }
    }

    for (const child of newCategoryChildren) {
      const index = newChannels.findIndex((c) => c.channelId === child.channelId);

      if (index !== -1) {
        newChannels[index] = { ...newChannels[index], order: child.order };
      }
    }

    setChannels(newChannels.sort((a, b) => a.order - b.order));
    setCategoryChildren(newCategoryChildren.sort((a, b) => a.order - b.order));
  };

  const handleAddChannelButtonClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    openCreateChannel(user.userId, serverId, selectedChannel?.channelId);
  };

  const handleChangeChannelNameButtonClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    openEditChannelName(user.userId, serverId, selectedChannel?.channelId ?? '');
  };

  const handleDeleteChannelButtonClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    deleteChannel(serverId, selectedChannel?.channelId ?? '', selectedChannel?.name ?? '');
  };

  const handleMoveUpButtonClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    changeOrder(currentIndex, currentIndex - 1);
  };

  const handleMoveDownButtonClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    changeOrder(currentIndex, currentIndex + 1);
  };

  const handleTopButtonClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    changeOrder(currentIndex, 0);
  };

  const handleBottomButtonClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    changeOrder(currentIndex, categoryChildren.length - 1);
  };

  const handleSelect = (channel: Types.MyChannel) => {
    setSelectedChannel(channel);
    setCategoryChildren(channels.filter((c) => c.categoryId === channel.categoryId && !c.isLobby).sort((a, b) => a.order - b.order));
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
      <div className="sticky top-0 z-1 flex flex-wrap justify-between w-full px-[5px] py-[8px] bg-[url('/channel/chn_toolbar_bg.png')] bg-[length:100%_100%]">
        <div
          className={`flex px-[3px] py-[5px] cursor-pointer border border-transparent hover:bg-surface-light-hover hover:border-border active:bg-surface-light-active before:block before:w-[16px] before:h-[16px] before:mr-[5px] before:content-[''] before:bg-position-[0_0] before:bg-auto before:bg-no-repeat before:bg-[url('/channel/channel_add.png')] ${!canAdd ? 'disabled' : ''}`}
          onClick={handleAddChannelButtonClick}
        >
          {t('create')}
        </div>
        <div
          className={`flex px-[3px] py-[5px] cursor-pointer border border-transparent hover:bg-surface-light-hover hover:border-border active:bg-surface-light-active before:block before:w-[16px] before:h-[16px] before:mr-[5px] before:content-[''] before:bg-position-[0_0] before:bg-auto before:bg-no-repeat before:bg-[url('/channel/channel_rename.png')] ${!canRename ? 'disabled' : ''}`}
          onClick={handleChangeChannelNameButtonClick}
        >
          {t('change-name')}
        </div>
        <div
          className={`flex px-[3px] py-[5px] cursor-pointer border border-transparent hover:bg-surface-light-hover hover:border-border active:bg-surface-light-active before:block before:w-[16px] before:h-[16px] before:mr-[5px] before:content-[''] before:bg-position-[0_0] before:bg-auto before:bg-no-repeat before:bg-[url('/channel/channel_delete.png')] ${!canDelete ? 'disabled' : ''}`}
          onClick={handleDeleteChannelButtonClick}
        >
          {t('delete')}
        </div>
        <div
          className={`flex px-[3px] py-[5px] cursor-pointer border border-transparent hover:bg-surface-light-hover hover:border-border active:bg-surface-light-active before:block before:w-[16px] before:h-[16px] before:mr-[5px] before:content-[''] before:bg-position-[0_0] before:bg-auto before:bg-no-repeat before:bg-[url('/channel/channel_up.png')] ${!canMoveUp ? 'disabled' : ''}`}
          onClick={handleMoveUpButtonClick}
        >
          {t('move-up')}
        </div>
        <div
          className={`flex px-[3px] py-[5px] cursor-pointer border border-transparent hover:bg-surface-light-hover hover:border-border active:bg-surface-light-active before:block before:w-[16px] before:h-[16px] before:mr-[5px] before:content-[''] before:bg-position-[0_0] before:bg-auto before:bg-no-repeat before:bg-[url('/channel/channel_down.png')] ${!canMoveDown ? 'disabled' : ''}`}
          onClick={handleMoveDownButtonClick}
        >
          {t('move-down')}
        </div>
        <div
          className={`flex px-[3px] py-[5px] cursor-pointer border border-transparent hover:bg-surface-light-hover hover:border-border active:bg-surface-light-active before:block before:w-[16px] before:h-[16px] before:mr-[5px] before:content-[''] before:bg-position-[0_0] before:bg-auto before:bg-no-repeat before:bg-[url('/channel/channel_head.png')] ${!canTop ? 'disabled' : ''}`}
          onClick={handleTopButtonClick}
        >
          {t('move-top')}
        </div>
        <div
          className={`flex px-[3px] py-[5px] cursor-pointer border border-transparent hover:bg-surface-light-hover hover:border-border active:bg-surface-light-active before:block before:w-[16px] before:h-[16px] before:mr-[5px] before:content-[''] before:bg-position-[0_0] before:bg-auto before:bg-no-repeat before:bg-[url('/channel/channel_end.png')] ${!canBottom ? 'disabled' : ''}`}
          onClick={handleBottomButtonClick}
        >
          {t('move-bottom')}
        </div>
      </div>
      <div className="popup-body">
        <div className="flex flex-col justify-start w-full h-full overflow-y-auto">
          <div className="flex flex-col" onClick={(e) => e.stopPropagation()}>
            {sortedChannels.map((c) =>
              c.type === 'category' ? <CategoryTab key={c.channelId} channels={channels} category={c} onSelect={handleSelect} /> : <ChannelTab key={c.channelId} channel={c} onSelect={handleSelect} />,
            )}
          </div>
        </div>
      </div>
      <div className="popup-footer">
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
