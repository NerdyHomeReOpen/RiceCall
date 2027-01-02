import type { BrowserWindow, Rectangle } from 'electron';
import { screen } from 'electron';

import type * as Types from '@/types';

import Logger from '@/utils/logger';

import { isWindowMaximized } from './electron';

export const MAIN_WINDOW_MIN_SIZE = { width: 806, height: 606 };
const MAIN_WINDOW_SIZE = { width: 900, height: 620 };
const HEADER_HEIGHT = 43;

// A user can drag the window with this much of its header.
const MIN_REACHABLE_WIDTH = 100;

// Windows counts the invisible border for resizing as part of the window, so one that touches the edge of the screen reaches past it.
const INVISIBLE_BORDER = 16;

const SAVE_DELAY_MS = 500;

type MainWindowState = NonNullable<Types.StoreType['mainWindowState']>;

type MainWindowStore = {
  get: (key: 'mainWindowState') => MainWindowState | null;
  set: (key: 'mainWindowState', state: MainWindowState) => void;
};

type Place = Pick<MainWindowState, 'bounds' | 'workArea'>;

// What was asked for when the window opened, and what it has been since: Electron rounds every edge outwards, from its units to pixels and back, so the two differ wherever the scale of the screen is not 100%.
type OpenedPlace = { asked: Place; actual: Rectangle };

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(value, max));

function isSame(a: Rectangle, b: Rectangle): boolean {
  return a.x === b.x && a.y === b.y && a.width === b.width && a.height === b.height;
}

function isReachable({ x, y, width }: Rectangle, area: Rectangle): boolean {
  const reachableWidth = Math.min(x + width, area.x + area.width) - Math.max(x, area.x);
  return reachableWidth >= MIN_REACHABLE_WIDTH && y >= area.y - INVISIBLE_BORDER && y + HEADER_HEIGHT <= area.y + area.height;
}

const getPlace = (bounds: Rectangle): Place => ({ bounds, workArea: screen.getDisplayMatching(bounds).workArea });

// Stays as the user left it unless the screen is gone or has changed; then the whole window moves onto the nearest one.
function toVisibleBounds({ bounds, workArea: savedWorkArea }: Place): Rectangle {
  const { workArea } = screen.getDisplayMatching(bounds);
  const isScreenChanged = !!savedWorkArea && !isSame(savedWorkArea, workArea);
  const isFitting = bounds.width <= workArea.width + INVISIBLE_BORDER && bounds.height <= workArea.height + INVISIBLE_BORDER;
  if (!isScreenChanged && isFitting && screen.getAllDisplays().some((display) => isReachable(bounds, display.workArea))) return bounds;
  const width = clamp(bounds.width, MAIN_WINDOW_MIN_SIZE.width, Math.max(MAIN_WINDOW_MIN_SIZE.width, workArea.width));
  const height = clamp(bounds.height, MAIN_WINDOW_MIN_SIZE.height, Math.max(MAIN_WINDOW_MIN_SIZE.height, workArea.height));

  return {
    x: clamp(bounds.x, workArea.x, Math.max(workArea.x, workArea.x + workArea.width - width)),
    y: clamp(bounds.y, workArea.y, Math.max(workArea.y, workArea.y + workArea.height - height)),
    width,
    height,
  };
}

// Remembers the size and place of the main window, and whether it is maximized, for the next start.
export class MainWindowStateKeeper {
  private state: MainWindowState | null;
  private saveTimer: NodeJS.Timeout | null = null;

  constructor(private store: MainWindowStore) {
    this.state = store.get('mainWindowState');
  }

  // Without a place Electron opens the window in the middle of the screen.
  public getInitialBounds(): Partial<Rectangle> {
    return this.state ? toVisibleBounds(this.state) : MAIN_WINDOW_SIZE;
  }

  public isMaximized(): boolean {
    return this.state?.isMaximized ?? false;
  }

  public watch(window: BrowserWindow): void {
    // A state from an older version has no work area yet.
    const asked: Place = { ...getPlace(this.state?.bounds ?? window.getBounds()), ...this.state };

    // Electron sizes a new window with the scale of the main screen, which is wrong on a screen with another one. The first window is set as well, so that the next start asks for the same and gets the same.
    window.setBounds(this.state ? toVisibleBounds(asked) : asked.bounds);

    const opened = { asked, actual: window.getBounds() };
    const remember = () => this.remember(window, opened);
    window.on('resize', remember);
    window.on('move', remember);
    window.on('maximize', remember);
    window.on('unmaximize', remember);
    window.on('enter-full-screen', remember);
    window.on('leave-full-screen', remember);
  }

  // Dragging reports every step, so the file is written once it has ended, and at the latest when the App quits.
  public save(): void {
    if (!this.saveTimer || !this.state) return;
    clearTimeout(this.saveTimer);
    this.saveTimer = null;

    try {
      this.store.set('mainWindowState', this.state);
    } catch (e) {
      new Logger('WINDOW').error(`Saving the main window state failed: ${e instanceof Error ? e.message : String(e)}`);
    }
  }

  // A hidden or minimized window is not where the user put it. Where it has been since it opened, the user has not moved it, and what was asked for stays: the rounding would make it larger at every start.
  private remember(window: BrowserWindow, { asked, actual }: OpenedPlace): void {
    if (!window.isVisible() || window.isMinimized()) return;
    const isMaximized = isWindowMaximized(window);
    const bounds = isMaximized ? window.getNormalBounds() : window.getBounds();
    const place = isSame(bounds, actual) ? asked : getPlace(bounds);
    this.state = { ...place, isMaximized };
    if (this.saveTimer) clearTimeout(this.saveTimer);
    this.saveTimer = setTimeout(() => this.save(), SAVE_DELAY_MS);
  }
}
