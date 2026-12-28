import dynamic from 'next/dynamic';
import React, { useRef } from 'react';

import { useResizeHandle } from '@/hooks/useResizeHandle';

import FriendPageHeader from './FriendPageHeader';
import FriendPageSidebar from './FriendPageSidebar';
import FriendPageContent from './FriendPageContent';

interface FriendPageProps {
  isVisible: boolean;
}

const FriendPageComponent: React.FC<FriendPageProps> = React.memo(({ isVisible }) => {
  const sidebarRef = useRef<HTMLDivElement>(null);
  const sidebarHandle = useResizeHandle(sidebarRef, 'width');

  return (
    <main className="flex flex-col w-full min-w-0 h-full min-h-0" style={isVisible ? {} : { display: 'none' }}>
      <header className="top-bar h-[49px] min-h-[49px] pt-[4px] pl-[4px]">
        <FriendPageHeader />
      </header>
      <main className="flex flex-1 min-h-0 bg-friend-background">
        <aside ref={sidebarRef} className="flex shrink-0 flex-col w-[270px] min-w-[200px] max-w-[500px] min-h-0">
          <FriendPageSidebar />
        </aside>
        <div className="resize-handle min-w-px bg-bottom-bar-border" {...sidebarHandle} />
        <main className="flex flex-1 flex-col min-w-0 min-h-0">
          <FriendPageContent />
        </main>
      </main>
    </main>
  );
});

FriendPageComponent.displayName = 'FriendPageComponent';

const FriendPage = dynamic(() => Promise.resolve(FriendPageComponent), { ssr: false });

export default FriendPage;
