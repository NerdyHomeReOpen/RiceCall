import dynamic from 'next/dynamic';
import React, { useEffect, useRef } from 'react';

import FriendPageHeader from './FriendPageHeader';
import FriendPageSidebar from './FriendPageSidebar';
import FriendPageContent from './FriendPageContent';

interface FriendPageProps {
  isVisible: boolean;
}

const FriendPageComponent: React.FC<FriendPageProps> = React.memo(({ isVisible }) => {
  const sidebarRef = useRef<HTMLDivElement>(null);
  const isResizingSidebarRef = useRef<boolean>(false);

  const handleSidebarHandleDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    isResizingSidebarRef.current = true;
  };

  const handleSidebarHandleMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isResizingSidebarRef.current || !sidebarRef.current) return;
    sidebarRef.current.style.width = `${e.clientX}px`;
  };

  useEffect(() => {
    const onPointerup = () => {
      isResizingSidebarRef.current = false;
    };

    document.addEventListener('pointerup', onPointerup);
    return () => document.removeEventListener('pointerup', onPointerup);
  }, []);

  return (
    <main className="flex flex-col w-full min-w-0 h-full min-h-0" style={isVisible ? {} : { display: 'none' }}>
      <header className="top-bar h-[49px] min-h-[49px] pt-[4px] pl-[4px]">
        <FriendPageHeader />
      </header>
      <main className="flex flex-1 min-h-0 bg-friend-background">
        <aside ref={sidebarRef} className="flex shrink-0 flex-col w-[270px] min-w-[200px] max-w-[500px] min-h-0">
          <FriendPageSidebar />
        </aside>
        <div
          className="resize-handle relative z-1 border-r border-r-bottom-bar-border -ml-[2px] not-hover:not-active:bg-transparent"
          onPointerDown={handleSidebarHandleDown}
          onPointerMove={handleSidebarHandleMove}
        />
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
