import React from 'react';

export function CardGridSkeleton({ count = 12 }) {
  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4">
      {Array.from({ length: count }).map((_, i) => (
        <div
          key={i}
          className="rounded-2xl bg-[#0e1428]/80 border border-white/10 overflow-hidden animate-pulse"
        >
          <div className="aspect-[2/3] bg-slate-800/70" />
          <div className="p-3.5 space-y-2">
            <div className="h-4 bg-slate-800 rounded w-3/4" />
            <div className="h-3 bg-slate-800/80 rounded w-1/2" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function PageLoader({ label = 'Loading CineMatch...' }) {
  return (
    <div className="min-h-[60vh] flex flex-col items-center justify-center gap-4">
      <div className="w-12 h-12 rounded-full border-4 border-purple-500/20 border-t-purple-500 animate-spin" />
      <p className="text-sm font-medium text-slate-400">{label}</p>
    </div>
  );
}
