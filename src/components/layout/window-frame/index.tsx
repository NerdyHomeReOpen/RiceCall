import React, { useEffect, useState } from 'react';

import * as ipc from '@/main/ipc';

// The main process does not tell when F11 fills the screen, but no other window is as large as the screen.
function isFillingScreen(): boolean {
  return window.innerWidth >= window.screen.width && window.innerHeight >= window.screen.height;
}

const WindowFrame: React.FC = React.memo(() => {
  const [isMaximized, setIsMaximized] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(isFillingScreen);

  useEffect(() => {
    const unsubscribes = [ipc.window.onMaximize(() => setIsMaximized(true)), ipc.window.onUnmaximize(() => setIsMaximized(false))];

    // A window that opens maximized is so before this component listens.
    setIsMaximized(ipc.window.getIsMaximized());

    return () => unsubscribes.forEach((unsubscribe) => unsubscribe());
  }, []);

  useEffect(() => {
    const onResize = () => setIsFullscreen(isFillingScreen());
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  if (isMaximized || isFullscreen) return null;
  return <div className="window-frame" />;
});

WindowFrame.displayName = 'WindowFrame';

export default WindowFrame;
