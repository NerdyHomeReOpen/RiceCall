import React, { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { getSortIndicator } from '@/utils/sorter';

const CHECK_COLUMN_WIDTH = 29;

interface SettingListProps {
  // Without a title the search box takes its place.
  title?: string;
  action?: React.ReactNode;
  footerAction?: React.ReactNode;
  // Puts a column with check boxes before the others; each row brings its own `<td className="check">`.
  hasCheckColumn?: boolean;
  fields: { translationKey: string; key: string; minWidth: number }[];
  query: string;
  sortField: string;
  sortDirection: 1 | -1;
  children: React.ReactNode;
  onQueryChange: (query: string) => void;
  onSort: (field: string) => void;
}

const SettingList: React.FC<SettingListProps> = React.memo(({ title, action, footerAction, hasCheckColumn = false, fields, query, sortField, sortDirection, children, onQueryChange, onSort }) => {
  const { t } = useTranslation();
  const headerRef = useRef<HTMLTableRowElement>(null);
  const startXRef = useRef<number>(0);
  const startWidthsRef = useRef<number[]>([]);
  const isResizingRef = useRef<boolean>(false);

  // Until a column is resized, the last one takes the room that the others leave.
  const [columnWidths, setColumnWidths] = useState<number[] | null>(null);

  const tableWidth = columnWidths ? `${columnWidths.reduce((sum, width) => sum + width, hasCheckColumn ? CHECK_COLUMN_WIDTH : 0)}px` : '100%';

  const getColumnWidth = (index: number): string | undefined => {
    if (columnWidths) return `${columnWidths[index]}px`;
    if (index < fields.length - 1) return `${fields[index].minWidth}px`;
    return undefined;
  };

  const handleQueryChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    onQueryChange(e.target.value);
  };

  const handleColumnHandleDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    isResizingRef.current = true;
    startXRef.current = e.clientX;
    startWidthsRef.current = Array.from(headerRef.current?.querySelectorAll<HTMLTableCellElement>('th:not(.check)') ?? [], (cell) => cell.offsetWidth);
  };

  const handleColumnHandleMove = (e: React.PointerEvent<HTMLDivElement>, index: number) => {
    if (!isResizingRef.current) return;
    const deltaX = e.clientX - startXRef.current;
    const startWidth = startWidthsRef.current[index];
    const minWidth = Math.min(fields[index].minWidth, startWidth);
    const maxWidth = fields[index].minWidth * 2.5;
    setColumnWidths(startWidthsRef.current.map((width, i) => (i === index ? Math.max(minWidth, Math.min(maxWidth, startWidth + deltaX)) : width)));
  };

  const handleColumnHandleClick = (e: React.MouseEvent<HTMLDivElement>) => {
    e.stopPropagation();
  };

  useEffect(() => {
    const onPointerup = () => {
      isResizingRef.current = false;
    };

    window.addEventListener('pointerup', onPointerup);
    return () => window.removeEventListener('pointerup', onPointerup);
  }, []);

  return (
    <div className="flex flex-1 flex-col min-h-0">
      <div className={`flex shrink-0 gap-[2px] items-center ${title ? 'min-h-[30px] mb-[6px]' : 'mb-[2px]'}`}>
        {title && <div className="setting-label shrink">{title}</div>}
        {action}
        <div className={`search-box flex-1 pl-[9px] ${title ? 'max-w-[290px] ml-auto' : 'max-w-[300px] h-[31px]'}`}>
          <div className="min-w-[16px] h-[16px] mr-[7px] bg-[url('/icon_widgetsearch.png')]" />
          <input
            name="search-query"
            type="text"
            className="search-input flex-1 min-w-0 p-0 border-0"
            placeholder={t('search-placeholder')}
            data-tooltip={t('search-placeholder')}
            value={query}
            onChange={handleQueryChange}
          />
          <div className="disabled min-w-[29px] h-[30px] bg-[url('/channel/search_pre.png')]" />
          <div className="disabled min-w-[29px] h-[30px] bg-[url('/channel/search_next.png')]" />
        </div>
      </div>
      <div className="setting-list">
        <table style={{ width: tableWidth }}>
          <thead>
            <tr ref={headerRef}>
              {hasCheckColumn && (
                <th className="check">
                  <input name="check-all" type="checkbox" checked={false} disabled readOnly />
                </th>
              )}
              {fields.map((field, index) => (
                <th key={field.key} style={{ width: getColumnWidth(index) }} onClick={() => onSort(field.key)}>
                  {`${t(field.translationKey)} ${getSortIndicator(sortField === field.key, sortDirection)}`}
                  <div className="resizer" onPointerDown={handleColumnHandleDown} onPointerMove={(e) => handleColumnHandleMove(e, index)} onClick={handleColumnHandleClick} />
                </th>
              ))}
            </tr>
          </thead>
          <tbody>{children}</tbody>
        </table>
      </div>
      <div className={`flex shrink-0 gap-[10px] items-center justify-between min-h-[21px] ${footerAction ? '' : 'mt-[5px]'}`}>
        {footerAction}
        <div className="pr-[2px] ml-auto leading-[15px] text-right">{t('right-click-to-process')}</div>
      </div>
    </div>
  );
});

SettingList.displayName = 'SettingList';

export default SettingList;
