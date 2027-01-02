import type * as Types from '@/types';

export function cleanMenu(items: Types.ContextMenuItem[]): Types.ContextMenuItem[] {
  const preFiltered = items.filter((item) => item.id === 'separator' || item.isShown !== false);
  const result: Types.ContextMenuItem[] = [];

  for (let i = 0; i < preFiltered.length; i++) {
    const current = preFiltered[i];

    if (current.id === 'separator') {
      if (result.length === 0) continue;
      const hasVisibleAfter = preFiltered.slice(i + 1).some((it) => it.id !== 'separator');
      if (!hasVisibleAfter) continue;
      if (result[result.length - 1].id === 'separator') continue;
    }

    result.push(current);
  }

  return result;
}

export function objectDiff<T extends object>(newObject: Partial<T>, originalObject: Partial<T>): Partial<T> {
  return Object.keys(newObject).reduce((result, key) => {
    if (newObject[key as keyof T] !== originalObject[key as keyof T]) {
      result[key as keyof T] = newObject[key as keyof T];
    }

    return result;
  }, {} as Partial<T>);
}

export * from './color';
export * from './context-menu';
export * from './default';
export * from './recorded-audio';
export * from './env';
export * from './language';
export * from './logger';
export * from './platform';
export * from './region';
export * from './sorter';
export * from './tag-converter';
