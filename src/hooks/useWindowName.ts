import { createContext, useContext, useEffect } from 'react';

export const WindowNameContext = createContext<(name: string) => void>(() => {});

// Gives the title bar the name of what the window is about, which only the window itself reads.
export function useWindowName(name: string | undefined): void {
  const changeName = useContext(WindowNameContext);

  useEffect(() => {
    if (name !== undefined) changeName(name);
  }, [name, changeName]);
}
