import React, { useCallback, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ChevronDownIcon, LogOutIcon, UserIcon } from 'lucide-react';
import { roleProfiles } from '../../data/navigation';
import { useClickOutside } from '../../hooks/useClickOutside';
import type { Role } from '../../types/medilink';
import { cn } from '../../utils/cn';
import { popoverMotion } from '../../utils/motion';
import { notify } from '../../utils/notify';
import { Avatar } from '../ui/Avatar';

interface UserMenuProps {
  role: Role;
  compact?: boolean;
  profileOverride?: {name: string;email: string;initials: string;label: string;workspace: string;};
  onProfile?: () => void;
  onLogout?: () => void;
}

export function UserMenu({ role, compact = false, profileOverride, onProfile, onLogout }: UserMenuProps) {
  const profile = profileOverride ?? roleProfiles[role];
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const close = useCallback(() => setOpen(false), []);
  useClickOutside(ref, close, open);

  const item = 'flex h-11 w-full items-center gap-3 rounded-lg px-3 text-sm font-medium transition-colors duration-150';

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`Account menu for ${profile.name}`}
        onClick={() => setOpen((o) => !o)}
        className={cn('flex h-11 items-center gap-2.5 rounded-lg pl-1 pr-1.5 transition-colors duration-150 hover:bg-canvas', open && 'bg-canvas')}>
        
        <Avatar initials={profile.initials} size="sm" />
        {!compact &&
        <span className="hidden text-left lg:block">
            <span className="block whitespace-nowrap text-sm font-semibold leading-tight text-ink-900">{profile.name}</span>
            <span className="block whitespace-nowrap text-xs text-ink-500">{profile.label}</span>
          </span>
        }
        {!compact && <ChevronDownIcon className="hidden h-4 w-4 text-ink-500 lg:block" aria-hidden />}
      </button>
      <AnimatePresence>
        {open &&
        <motion.div
          {...popoverMotion}
          role="menu"
          className="absolute right-0 top-full z-40 mt-2 w-64 origin-top-right rounded-card border border-line bg-white p-1.5 shadow-pop">
          
            <div className="flex items-center gap-3 px-3 py-2.5">
              <Avatar initials={profile.initials} />
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-ink-900">{profile.name}</p>
                <p className="truncate text-xs text-ink-500">{profile.email}</p>
              </div>
            </div>
            <div className="my-1 h-px bg-line" />
            <button
            type="button"
            role="menuitem"
            className={cn(item, 'text-ink-800 hover:bg-canvas')}
            onClick={() => {
              setOpen(false);
              if (onProfile) onProfile();else
              notify({ tone: 'info', title: 'Opening profile', description: `${profile.name} · ${profile.workspace}` });
            }}>
            
              <UserIcon className="h-4 w-4 text-ink-500" aria-hidden />
              Profile
            </button>
            <button
            type="button"
            role="menuitem"
            className={cn(item, 'text-danger-700 hover:bg-danger-50')}
            onClick={() => {
              setOpen(false);
              onLogout?.();
              notify({ tone: 'success', title: 'Signed out', description: 'You have been safely logged out of MediLink.' });
            }}>
            
              <LogOutIcon className="h-4 w-4" aria-hidden />
              Logout
            </button>
          </motion.div>
        }
      </AnimatePresence>
    </div>);

}