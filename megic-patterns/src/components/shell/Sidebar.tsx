import React from 'react';
import { Building2Icon, LifeBuoyIcon, XIcon } from 'lucide-react';
import { roleMenus, roleProfiles } from '../../data/navigation';
import type { StaffRole } from '../../types/medilink';
import { cn } from '../../utils/cn';
import { Logo } from './Logo';

interface SidebarProps {
  role: StaffRole;
  activeItem: string;
  onNavigate: (label: string) => void;
  onClose?: () => void;
  className?: string;
  badges?: Record<string, number>;
  workspace?: string;
}

export function Sidebar({ role, activeItem, onNavigate, onClose, className, badges, workspace }: SidebarProps) {
  const profile = roleProfiles[role];

  return (
    <aside className={cn('flex h-full w-64 flex-col border-r border-line bg-white', className)} aria-label={`${profile.label} navigation`}>
      <div className="flex h-16 shrink-0 items-center justify-between px-5">
        <Logo />
        {onClose &&
        <button type="button" aria-label="Close navigation menu" onClick={onClose} className="grid h-10 w-10 place-items-center rounded-lg text-ink-600 hover:bg-canvas">
            <XIcon className="h-5 w-5" />
          </button>
        }
      </div>

      <div className="mx-4 mb-4 flex items-center gap-3 rounded-lg border border-line bg-canvas px-3 py-2.5">
        <Building2Icon className="h-4 w-4 shrink-0 text-primary-600" aria-hidden />
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-ink-900">{workspace ?? profile.workspace}</p>
          <p className="text-xs text-ink-500">{profile.label}</p>
        </div>
      </div>

      <nav className="flex-1 overflow-y-auto px-3">
        <ul className="space-y-0.5">
          {roleMenus[role].map((item) => {
            const active = item.label === activeItem;
            const Icon = item.icon;
            const badge = badges ? badges[item.label] : item.badge;
            return (
              <li key={item.label}>
                <button
                  type="button"
                  aria-current={active ? 'page' : undefined}
                  onClick={() => onNavigate(item.label)}
                  className={cn(
                    'flex h-11 w-full items-center gap-3 rounded-lg px-3 text-sm font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary-500/25',
                    active ? 'bg-primary-50 text-primary-700' : 'text-ink-700 hover:bg-canvas hover:text-ink-900'
                  )}>
                  
                  <Icon className={cn('h-[18px] w-[18px] shrink-0', active ? 'text-primary-600' : 'text-ink-500')} aria-hidden />
                  <span className="flex-1 truncate text-left">{item.label}</span>
                  {badge !== undefined && badge > 0 &&
                  <span
                    className={cn(
                      'rounded-full px-2 py-0.5 text-xs font-semibold tabular-nums',
                      active ? 'bg-primary-600 text-white' : 'bg-canvas text-ink-600'
                    )}>
                    
                      {badge}
                    </span>
                  }
                </button>
              </li>);

          })}
        </ul>
      </nav>

      <div className="border-t border-line p-3">
        <button type="button" className="flex h-11 w-full items-center gap-3 rounded-lg px-3 text-sm font-medium text-ink-700 transition-colors duration-150 hover:bg-canvas">
          <LifeBuoyIcon className="h-[18px] w-[18px] text-ink-500" aria-hidden />
          Help & support
        </button>
      </div>
    </aside>);

}