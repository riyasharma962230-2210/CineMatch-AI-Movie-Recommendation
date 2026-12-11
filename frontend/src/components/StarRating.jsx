import React, { useState } from 'react';
import { Star } from 'lucide-react';

export default function StarRating({
  value = 0,
  onChange,
  readonly = false,
  size = 'md',
  showValue = true,
}) {
  const [hoverVal, setHoverVal] = useState(0);
  const displayVal = hoverVal || value || 0;

  const iconSize = size === 'sm' ? 'w-3.5 h-3.5' : size === 'lg' ? 'w-6 h-6' : 'w-4 h-4';

  return (
    <div className="inline-flex items-center gap-1.5">
      <div
        className="inline-flex items-center gap-0.5"
        onMouseLeave={() => !readonly && setHoverVal(0)}
      >
        {[1, 2, 3, 4, 5].map((star) => {
          const active = star <= Math.round(displayVal);
          return (
            <button
              key={star}
              type="button"
              disabled={readonly}
              onClick={() => !readonly && onChange?.(star)}
              onMouseEnter={() => !readonly && setHoverVal(star)}
              className={`transition-transform ${
                readonly ? 'cursor-default' : 'cursor-pointer hover:scale-125 focus:outline-none'
              }`}
              aria-label={`Rate ${star} star${star > 1 ? 's' : ''}`}
            >
              <Star
                className={`${iconSize} transition-colors ${
                  active
                    ? 'fill-amber-400 text-amber-400 drop-shadow-[0_0_6px_rgba(251,191,36,0.45)]'
                    : 'text-slate-600 hover:text-amber-300/70'
                }`}
              />
            </button>
          );
        })}
      </div>
      {showValue && value > 0 && (
        <span className="text-xs font-semibold text-amber-300 ml-0.5">{Number(value).toFixed(1)}</span>
      )}
    </div>
  );
}
