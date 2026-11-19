import React from 'react';
import { Link, LinkProps } from 'react-router-dom';
import { buttonClasses } from './Button';

interface LinkButtonProps extends LinkProps {
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg';
  leftIcon?: React.ReactNode;
  fullWidth?: boolean;
}

export function LinkButton({ variant = 'primary', size = 'md', leftIcon, fullWidth, className, children, ...props }: LinkButtonProps) {
  return (
    <Link className={buttonClasses(variant, size, `${fullWidth ? 'w-full' : ''} ${className ?? ''}`)} {...props}>
      {leftIcon}
      {children}
    </Link>);

}