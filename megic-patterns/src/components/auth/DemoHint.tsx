import React from 'react';

export function DemoHint({ children }: {children: React.ReactNode;}) {
  return (
    <p className="rounded-lg border border-dashed border-line-strong bg-canvas px-3 py-2 text-xs text-ink-600">
      <span className="font-semibold text-ink-800">Demo · </span>
      {children}
    </p>);

}