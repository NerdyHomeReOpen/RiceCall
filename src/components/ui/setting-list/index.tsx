import React, { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { getSortIndicator } from '@/utils/sorter';

interface SettingListProps {
  title: string;
  action?: React.ReactNode;
  fields: { translationKey: string; key: string; minWidth: number }[];
  query: string;
  sortField: string;
  sortDirection: 1 | -1;
  children: (columnWidths: number[]) => React.ReactNode;
  onQueryChange: (query: string) => void;
  onSort: (field: string) => void;
}

const SettingList: React.FC<SettingListProps> = React.memo(({ title, action, fields, query, sortField, sortDirection, children, onQueryChange, onSort }) => {
  const { t } = useTranslation();
  const startXRef = useRef<number>(0);
  const startWidthRef = useRef<number>(0);
  const isResizingRef = useRef<boolean>(false);
  const [columnWidths, setColumnWidths] = useState<number[]>(fields.map((field) => field.minWidth));

  const handleQueryChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    onQueryChange(e.target.value);
  };

  const handleColumnHandleDown = (e: React.PointerEvent<HTMLDivElement>, index: number) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    isResizingRef.current = true;
    startXRef.current = e.clientX;
    startWidthRef.current = columnWidths[index];
  };

  const handleColumnHandleMove = (e: React.PointerEvent<HTMLDivElement>, index: number) => {
    if (!isResizingRef.current) return;
    const deltaX = e.clientX - startXRef.current;
    const minWidth = fields[index].minWidth;
    const maxWidth = minWidth * 2.5;

    setColumnWidths((prev) => {
      const next = [...prev];
      next[index] = Math.max(minWidth, Math.min(maxWidth, startWidthRef.current + deltaX));
      return next;
    });
  };

  useEffect(() => {
    const onPointerup = () => {
      isResizingRef.current = false;
    };

    window.addEventListener('pointerup', onPointerup);
    return () => window.removeEventListener('pointerup', onPointerup);
  }, []);

  return (
    <div className="col flex-1 min-h-0">
      <div className="input-box row justify-between">
        <div className={`label ${action ? 'shrink' : ''}`}>{title}</div>
        <div className={action ? 'row' : 'contents'}>
          {action}
          <div className="search-box">
            <div className="search-icon" />
            <input name="search-query" type="text" className="search-input" placeholder={t('search-placeholder')} value={query} onChange={handleQueryChange} />
          </div>
        </div>
      </div>
      <div className="input-box col flex-1 min-h-0">
        <table className="flex-1 min-h-0">
          <thead>
            <tr>
              {fields.map((field, index) => (
                <th key={field.key} style={{ width: `${columnWidths[index]}px` }} onClick={() => onSort(field.key)}>
                  {`${t(field.translationKey)} ${getSortIndicator(sortField === field.key, sortDirection)}`}
                  <div className="resizer" onPointerDown={(e) => handleColumnHandleDown(e, index)} onPointerMove={(e) => handleColumnHandleMove(e, index)} />
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="table">{children(columnWidths)}</tbody>
        </table>
        <div className="note-text">{t('right-click-to-process')}</div>
      </div>
    </div>
  );
});

SettingList.displayName = 'SettingList';

export default SettingList;
