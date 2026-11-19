import React from 'react';
import { cn } from '../../utils/cn';

export function StaffPage({ children, className, width = 'wide' }: {children: React.ReactNode;className?: string;width?: 'wide' | 'medium';}) {
  return <div className={cn('mx-auto w-full px-4 py-6 sm:px-6 lg:px-8', width === 'wide' ? 'max-w-[1400px]' : 'max-w-4xl', className)}>{children}</div>;
}