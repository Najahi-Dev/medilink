import React from 'react';
import { cn } from '../../utils/cn';

interface SpecimenProps {
  title: string;
  description?: string;
  children: React.ReactNode;
  bare?: boolean;
  className?: string;
}

export function Specimen({ title, description, children, bare = false, className }: SpecimenProps) {
  return (
    <div className={className}>
      <div className="mb-4">
        <h3 className="text-base font-semibold text-ink-900">{title}</h3>
        {description && <p className="mt-0.5 max-w-3xl text-sm text-ink-500">{description}</p>}
      </div>
      {bare ? children : <div className="rounded-card border border-line bg-white p-5 shadow-card sm:p-6">{children}</div>}
    </div>);

}