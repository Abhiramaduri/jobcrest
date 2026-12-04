import React from 'react';
import { Star } from 'lucide-react';

export const StarRating = ({
  value = 0,
  onChange,
  size = 'sm',
  showValue = false,
}) => {
  const interactive = typeof onChange === 'function';
  const sizeClass =
    size === 'lg' ? 'w-5 h-5' : size === 'md' ? 'w-4 h-4' : 'w-3.5 h-3.5';

  return (
    <div className="inline-flex items-center gap-1">
      <div className="flex items-center gap-0.5">
        {[1, 2, 3, 4, 5].map((star) => {
          const filled = star <= Math.round(value);
          if (!interactive) {
            return (
              <Star
                key={star}
                className={`${sizeClass} ${
                  filled
                    ? 'text-amber-500 fill-amber-400'
                    : 'text-sand-border'
                }`}
              />
            );
          }

          return (
            <button
              key={star}
              type="button"
              onClick={() => onChange(star)}
              className="p-0.5 hover:scale-110 transition-transform"
              aria-label={`Rate ${star} star${star > 1 ? 's' : ''}`}
            >
              <Star
                className={`${sizeClass} ${
                  star <= value
                    ? 'text-amber-500 fill-amber-400'
                    : 'text-sand-border hover:text-amber-300'
                }`}
              />
            </button>
          );
        })}
      </div>
      {showValue && value > 0 && (
        <span className="text-xs font-bold text-ink-charcoal ml-0.5">
          {Number(value).toFixed(1)}
        </span>
      )}
    </div>
  );
};

export default StarRating;
