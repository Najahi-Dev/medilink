import React from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeftIcon } from 'lucide-react';

interface PageHeaderProps {
  title: string;
  subtitle?: React.ReactNode;
  backTo?: string;
  backLabel?: string;
  actions?: React.ReactNode;
}

export function PageHeader({ title, subtitle, backTo, backLabel = 'Back', actions }: PageHeaderProps) {
  return (
    <div className="mb-6">
      {backTo &&
      <Link to={backTo} className="-ml-1 mb-2 inline-flex h-9 items-center gap-1 rounded-md pr-2 text-sm font-semibold text-primary-700 hover:underline">
          <ChevronLeftIcon className="h-4 w-4" aria-hidden />
          {backLabel}
        </Link>
      }
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold tracking-tight text-ink-900 sm:text-3xl">{title}</h1>
          {subtitle && <p className="mt-1 text-sm text-ink-600">{subtitle}</p>}
        </div>
        {actions}
      </div>
    </div>);

}