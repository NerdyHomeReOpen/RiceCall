import React from 'react';

interface PageButtonsProps {
  page: number;
  totalPages: number;
  onPageChange: (page: number) => void;
}

const MAX_NUMBERS = 5;

// The arrows of the picture stand side by side, and after them the same ones in grey.
const ARROW_CLASS =
  "flex shrink-0 items-center justify-center w-[20px] h-[20px] bg-transparent cursor-pointer before:w-[11px] before:h-[11px] before:content-[''] before:bg-[url('/btn_turn_page.png')]";

const PageButtons: React.FC<PageButtonsProps> = React.memo(({ page, totalPages, onPageChange }) => {
  const firstNumber = Math.max(1, Math.min(page - Math.floor(MAX_NUMBERS / 2), totalPages - MAX_NUMBERS + 1));
  const numbers = Array.from({ length: Math.min(MAX_NUMBERS, totalPages) }, (_, index) => firstNumber + index);
  const isFirstPage = page === 1;
  const isLastPage = page === totalPages;

  return (
    <div className="flex gap-[5px] items-center min-w-0">
      <button type="button" className={`${ARROW_CLASS} before:bg-position-[0_0] disabled:before:bg-position-[-44px_0]`} onClick={() => onPageChange(1)} disabled={isFirstPage} />
      <button type="button" className={`${ARROW_CLASS} before:bg-position-[-11px_0] disabled:before:bg-position-[-55px_0]`} onClick={() => onPageChange(page - 1)} disabled={isFirstPage} />
      {numbers.map((number) => (
        <button
          key={number}
          type="button"
          className={`w-[40px] min-w-fit h-[20px] text-center cursor-pointer ${number === page ? 'text-title-color bg-main-color' : 'text-text-color bg-transparent hover:bg-history-page-hover'}`}
          onClick={() => onPageChange(number)}
          aria-current={number === page ? 'page' : undefined}
        >
          {number}
        </button>
      ))}
      <button type="button" className={`${ARROW_CLASS} before:bg-position-[-22px_0] disabled:before:bg-position-[-66px_0]`} onClick={() => onPageChange(page + 1)} disabled={isLastPage} />
      <button type="button" className={`${ARROW_CLASS} before:bg-position-[-33px_0] disabled:before:bg-position-[-77px_0]`} onClick={() => onPageChange(totalPages)} disabled={isLastPage} />
    </div>
  );
});

PageButtons.displayName = 'PageButtons';

export default PageButtons;
