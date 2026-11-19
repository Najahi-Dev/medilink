import React from 'react';
import { cn } from '../../utils/cn';

interface AvatarProps {
  initials: string;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const sizes = {
  sm: 'h-8 w-8 text-xs',
  md: 'h-10 w-10 text-sm',
  lg: 'h-12 w-12 text-base'
};

export function Avatar({ initials, size = 'md', className }: AvatarProps) {
  return (
    <span
      className={cn('grid shrink-0 place-items-center rounded-full bg-primary-100 font-semibold text-primary-800', sizes[size], className)}
      aria-hidden>
      
      {initials}
    </span>);

}

export function initialsOf(name: string) {
  return name.
  replace('Dr. ', '').
  split(' ').
  map((p) => p[0]).
  slice(0, 2).
  join('');
}