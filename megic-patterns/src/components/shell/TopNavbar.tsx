import React from 'react';
import { MenuIcon, SearchIcon } from 'lucide-react';
import { roleMenus } from '../../data/navigation';
import { patientNotifications, staffNotifications } from '../../data/notifications';
import type { Role } from '../../types/medilink';
import { cn } from '../../utils/cn';
import { Input } from '../ui/Input';
import { Logo } from './Logo';
import { NotificationBell } from './NotificationBell';
import { UserMenu } from './UserMenu';

interface TopNavbarProps {
  role: Role;
  title?: string;
  onMenuClick?: () => void;
  menuButtonClassName?: string;
  compact?: boolean;
  activeItem?: string;
  onNavigate?: (label: string) => void;
}

export function TopNavbar({ role, title, onMenuClick, menuButtonClassName, compact = false, activeItem, onNavigate }: TopNavbarProps) {
  const isPatient = role === 'patient';

  return (
    <header className="flex h-16 shrink-0 items-center gap-2 border-b border-line bg-white px-3 sm:px-5">
      {onMenuClick &&
      <button
        type="button"
        aria-label="Open navigation menu"
        onClick={onMenuClick}
        className={cn('grid h-11 w-11 shrink-0 place-items-center rounded-lg text-ink-700 transition-colors duration-150 hover:bg-canvas', menuButtonClassName)}>
        
          <MenuIcon className="h-5 w-5" />
        </button>
      }

      {isPatient ?
      <>
          <Logo />
          {!compact &&
        <nav aria-label="Primary" className="ml-6 hidden items-center gap-1 md:flex">
              {roleMenus.patient.map((item) => {
            const active = item.label === activeItem;
            return (
              <button
                key={item.label}
                type="button"
                aria-current={active ? 'page' : undefined}
                onClick={() => onNavigate?.(item.label)}
                className={cn(
                  'h-10 whitespace-nowrap rounded-lg px-3 text-sm font-medium transition-colors duration-150',
                  active ? 'bg-primary-50 text-primary-700' : 'text-ink-600 hover:bg-canvas hover:text-ink-900'
                )}>
                
                    {item.label}
                  </button>);

          })}
            </nav>
        }
        </> :

      <p className="min-w-0 truncate text-base font-semibold text-ink-900">{title}</p>
      }

      <div className="ml-auto flex items-center gap-1 sm:gap-2">
        {!isPatient &&
        <div className="mr-2 hidden w-64 2xl:block">
            <Input aria-label="Search" placeholder="Search patients, IDs…" leftIcon={<SearchIcon />} className="h-10" />
          </div>
        }
        <NotificationBell items={isPatient ? patientNotifications : staffNotifications} />
        <span className="mx-1 hidden h-6 w-px bg-line sm:block" aria-hidden />
        <UserMenu role={role} compact={compact || isPatient} />
      </div>
    </header>);

}