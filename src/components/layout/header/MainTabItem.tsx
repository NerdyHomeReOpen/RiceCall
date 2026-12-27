import React from 'react';

import { leaveServer } from '@/actions';

interface TabType {
  id: 'home' | 'friends' | 'server';
  label: string;
}

interface MainTabItemProps {
  tab: TabType;
  currentServerId: string | null;
  isSelected: boolean;
  onTabSelect: (tabId: 'home' | 'friends' | 'server') => void;
}

const MainTabItem = React.memo(({ tab, currentServerId, isSelected, onTabSelect }: MainTabItemProps) => {
  const handleTabClick = () => {
    onTabSelect(tab.id);
  };

  const handleCloseButtonClick = (e: React.MouseEvent<SVGSVGElement>) => {
    e.stopPropagation();
    if (!currentServerId) return;
    leaveServer(currentServerId);
  };

  if (tab.id === 'server' && !currentServerId) return null;

  return (
    <div
      data-tab-id={tab.id}
      className={`main-tab [-webkit-app-region:no-drag] ${tab.id === 'server' ? 'shrink max-w-[200px] px-[26px]' : ''} ${isSelected ? 'selected' : ''}`}
      onClick={handleTabClick}
    >
      <div className="truncate">{tab.label}</div>
      {tab.id === 'server' && (
        <svg
          className="absolute right-[10px] w-[12px] h-[12px] rounded-[50%] shadow-[0_0_2px_var(--tab-close-shadow)]"
          onClick={handleCloseButtonClick}
          xmlns="http://www.w3.org/2000/svg"
          width="12"
          height="12"
          viewBox="0 0 24 24"
        >
          <circle cx="12" cy="12" r="12" fill="var(--main-color)" />
          <path d="M17 7L7 17M7 7l10 10" stroke="var(--text-inverse)" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      )}
    </div>
  );
});

MainTabItem.displayName = 'MainTabItem';

export default MainTabItem;
