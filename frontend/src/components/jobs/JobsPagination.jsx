import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import Button from '../common/Button';

export const JobsPagination = ({
  currentPage,
  totalPages,
  totalCount,
  pageSize = 20,
  hasPrev,
  hasNext,
  onPageChange,
}) => {
  if (totalPages <= 1) return null;

  const pageItems = Array.from({ length: totalPages }, (_, i) => i + 1)
    .filter(
      (p) => p === 1 || p === totalPages || Math.abs(p - currentPage) <= 1
    )
    .reduce((acc, p, idx, arr) => {
      if (idx > 0 && p - arr[idx - 1] > 1) {
        acc.push(`ellipsis-${p}`);
      }
      acc.push(p);
      return acc;
    }, []);

  return (
    <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-4 border-t border-sand-border">
      <p className="text-xs text-ink-muted">
        Showing{' '}
        <span className="font-semibold text-ink-charcoal">
          {(currentPage - 1) * pageSize + 1}
        </span>
        –
        <span className="font-semibold text-ink-charcoal">
          {Math.min(currentPage * pageSize, totalCount)}
        </span>{' '}
        of <span className="font-semibold text-ink-charcoal">{totalCount}</span> jobs
      </p>

      <div className="flex items-center gap-1.5">
        <Button
          variant="outline"
          size="sm"
          icon={ChevronLeft}
          onClick={() => onPageChange(currentPage - 1)}
          disabled={!hasPrev && currentPage <= 1}
        >
          Prev
        </Button>

        {pageItems.map((item) =>
          typeof item === 'string' ? (
            <span key={item} className="px-2 text-xs text-ink-subtle">
              …
            </span>
          ) : (
            <button
              key={item}
              type="button"
              onClick={() => onPageChange(item)}
              className={`min-w-[34px] h-[34px] px-2.5 rounded-lg text-xs font-semibold transition-colors ${
                item === currentPage
                  ? 'bg-wine-deep text-white shadow-wine-sm'
                  : 'bg-white border border-sand-border text-ink-charcoal hover:border-wine-burgundy hover:text-wine-deep'
              }`}
            >
              {item}
            </button>
          )
        )}

        <Button
          variant="outline"
          size="sm"
          onClick={() => onPageChange(currentPage + 1)}
          disabled={!hasNext && currentPage >= totalPages}
        >
          Next <ChevronRight className="w-4 h-4" />
        </Button>
      </div>
    </div>
  );
};

export default JobsPagination;
