import dynamic from 'next/dynamic';
import React, { useRef } from 'react';

import { useResizeHandle } from '@/hooks/useResizeHandle';

import ServerPageSidebar from './ServerPageSidebar';
import ServerPageContent from './ServerPageContent';

interface ServerPageProps {
  isVisible: boolean;
}

const ServerPageComponent: React.FC<ServerPageProps> = React.memo(({ isVisible }) => {
  const sidebarRef = useRef<HTMLDivElement>(null);
  const sidebarHandle = useResizeHandle(sidebarRef, 'width');

  return (
    <main className="flex flex-col w-full min-w-0 h-full min-h-0" style={isVisible ? {} : { display: 'none' }}>
      <main className="group/page flex flex-1 min-h-0">
        {/* A width that the user drags is set on the element, so it stays when the layout changes. */}
        <aside ref={sidebarRef} className="flex flex-col w-[270px] group-has-[.three-line-layout]/page:w-[250px] min-w-[250px] max-w-[480px] min-h-0 bg-sidebar">
          <ServerPageSidebar />
        </aside>
        {/* The first column of the picture is empty, so the line begins at the second one. */}
        <div className="resize-handle min-w-[3px] -ml-[3px] bg-[url('/channel/chn_ver_spliter.png')] bg-size-[100%_100%] before:left-px" {...sidebarHandle} />
        <main className="flex flex-1 flex-col min-w-min min-h-0">
          <ServerPageContent />
        </main>
      </main>
    </main>
  );
});

ServerPageComponent.displayName = 'ServerPageComponent';

const ServerPage = dynamic(() => Promise.resolve(ServerPageComponent), { ssr: false });

export default ServerPage;
