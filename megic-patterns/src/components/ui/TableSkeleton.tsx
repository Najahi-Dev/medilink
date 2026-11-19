import React from 'react';
import { Skeleton } from './Skeleton';

export function TableSkeleton({ rows = 5 }: {rows?: number;}) {
  return (
    <div role="status" aria-label="Loading appointments" className="divide-y divide-line">
      {Array.from({ length: rows }).map((_, i) =>
      <div key={i} className="flex items-center gap-4 px-4 py-4 sm:px-5">
          <Skeleton className="h-9 w-9 shrink-0 rounded-full" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-3.5 w-40 max-w-full" />
            <Skeleton className="h-3 w-24" />
          </div>
          <Skeleton className="hidden h-3.5 w-32 md:block" />
          <Skeleton className="hidden h-3.5 w-28 lg:block" />
          <Skeleton className="h-6 w-20 rounded-full" />
        </div>
      )}
    </div>);

}