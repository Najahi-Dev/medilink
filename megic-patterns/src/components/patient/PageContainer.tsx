import React from 'react';
import { cn } from '../../utils/cn';

export function PageContainer({ children, width = 'default', className }: {children: React.ReactNode;width?: 'narrow' | 'medium' | 'default';className?: string;}) {
  return (
    <div className={cn('mx-auto w-full px-4 py-5 sm:px-6 md:py-8', width === 'narrow' ? 'max-w-2xl' : width === 'medium' ? 'max-w-4xl' : 'max-w-6xl', className)}>
      {children}
    </div>);

}