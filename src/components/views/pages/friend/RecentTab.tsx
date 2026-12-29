import Image from 'next/image';
import React from 'react';
import { shallowEqual } from 'react-redux';

import * as Store from '@/store';

import { useAppDispatch, useAppSelector } from '@/hooks/useStore';

interface RecentTabProps {
  tabId: string;
  name: string;
  iconUrl: string;
  // What a double click opens. Without it the tab has no function yet and is grey.
  onOpen?: () => void;
}

const RecentTab: React.FC<RecentTabProps> = React.memo(({ tabId, name, iconUrl, onOpen }) => {
  const dispatch = useAppDispatch();
  const itemId = `recent-${tabId}`;
  const isSelected = useAppSelector((state) => state.ui.selectedItemId === itemId, shallowEqual);

  const handleTabClick = () => {
    if (!onOpen) return;
    dispatch(Store.setSelectedItemId(isSelected ? null : itemId));
  };

  return (
    <div className={`friend-item flex gap-[10px] items-center h-[54px] pl-[4px] mr-[2px] ${isSelected ? 'selected' : ''} ${onOpen ? '' : 'disabled'}`} onClick={handleTabClick} onDoubleClick={onOpen}>
      <Image className="shrink-0" src={iconUrl} alt="" width={42} height={42} draggable="false" />
      <div className={`h-[40px] truncate font-bold ${onOpen ? 'text-text-friend-name' : ''}`}>{name}</div>
    </div>
  );
});

RecentTab.displayName = 'RecentTab';

export default RecentTab;
