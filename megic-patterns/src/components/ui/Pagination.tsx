import React from 'react';
import { ChevronLeftIcon, ChevronRightIcon } from 'lucide-react';
import { cn } from '../../utils/cn';

interface PaginationProps {
  page: number;
  pageCount: number;
  pageSize: number;
  total: number;
  onChange: (page: number) => void;
}

export function Pagination({ page, pageCount, pageSize, total, onChange }: PaginationProps) {
  const from = (page - 1) * pageSize + 1;
  const to = Math.min(total, page * pageSize);
  const btn =
  'grid h-9 min-w-[36px] place-items-center rounded-lg px-2 text-sm font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary-500/25 disabled:pointer-events-none disabled:opacity-40';

  return (
    <nav aria-label="Pagination" className="flex flex-col gap-3 border-t border-line px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-5">
      <p className="text-sm text-ink-600">
        Showing <span className="font-semibold text-ink-900">{from}–{to}</span> of <span className="font-semibold text-ink-900">{total}</span>
      </p>
      <div className="flex items-center gap-1">
        <button type="button" className={cn(btn, 'text-ink-700 hover:bg-canvas')} onClick={() => onChange(page - 1)} disabled={page === 1} aria-label="Previous page">
          <ChevronLeftIcon className="h-4 w-4" />
        </button>
        {Array.from({ length: pageCount }, (_, i) => i + 1).map((p) =>
        <button
          key={p}
          type="button"
          onClick={() => onChange(p)}
          aria-current={p === page ? 'page' : undefined}
          className={cn(btn, p === page ? 'bg-primary-600 text-white' : 'text-ink-700 hover:bg-canvas')}>
          
            {p}
          </button>
        )}
        <button type="button" className={cn(btn, 'text-ink-700 hover:bg-canvas')} onClick={() => onChange(page + 1)} disabled={page === pageCount} aria-label="Next page">
          <ChevronRightIcon className="h-4 w-4" />
        </button>
      </div>
    </nav>);

}