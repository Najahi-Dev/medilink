import React from 'react';

export function SpecimenRow({ label, children }: {label: string;children: React.ReactNode;}) {
  return (
    <div className="grid gap-3 sm:grid-cols-[120px_1fr] sm:items-center">
      <p className="text-sm font-medium text-ink-500">{label}</p>
      <div className="flex flex-wrap items-center gap-3">{children}</div>
    </div>);

}