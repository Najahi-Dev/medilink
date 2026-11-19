import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { BellIcon } from 'lucide-react';
import { roleMenus } from '../../data/navigation';
import { useAuth } from '../../contexts/AuthContext';
import { usePatientData } from '../../contexts/PatientDataContext';
import { cn } from '../../utils/cn';
import { formatPatientId } from '../../utils/validation';
import { Logo } from '../shell/Logo';
import { UserMenu } from '../shell/UserMenu';
import { initialsOf } from '../ui/Avatar';
import { patientTabPaths } from '../../utils/patientTabs';

export function PatientTopBar({ activeTab, chatUnread }: {activeTab: string;chatUnread: number;}) {
  const { patient, signOut } = useAuth();
  const { notifications, profile } = usePatientData();
  const navigate = useNavigate();
  const unread = notifications.filter((n) => n.unread).length;

  return (
    <header className="sticky top-0 z-30 border-b border-line bg-white">
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-4 px-4 sm:px-6">
        <Link to="/app" aria-label="MediLink home" className="rounded-lg">
          <Logo />
        </Link>
        <nav aria-label="Primary" className="ml-4 hidden items-center gap-1 md:flex">
          {roleMenus.patient.map((item) => {
            const active = item.label === activeTab;
            const badge = item.label === 'Chat' ? chatUnread : 0;
            return (
              <Link
                key={item.label}
                to={patientTabPaths[item.label]}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'flex h-10 items-center gap-2 whitespace-nowrap rounded-lg px-3 text-sm font-medium transition-colors duration-150',
                  active ? 'bg-primary-50 text-primary-700' : 'text-ink-600 hover:bg-canvas hover:text-ink-900'
                )}>
                
                {item.label}
                {badge > 0 && <span className="rounded-full bg-danger-600 px-1.5 text-[11px] font-semibold text-white">{badge}</span>}
              </Link>);

          })}
        </nav>
        <div className="ml-auto flex items-center gap-1">
          <Link
            to="/app/notifications"
            aria-label={`Notifications, ${unread} unread`}
            className="relative grid h-11 w-11 place-items-center rounded-lg text-ink-700 transition-colors duration-150 hover:bg-canvas">
            
            <BellIcon className="h-5 w-5" />
            {unread > 0 &&
            <span className="absolute right-1.5 top-1.5 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-danger-600 px-1 text-[11px] font-semibold text-white ring-2 ring-white">
                {unread}
              </span>
            }
          </Link>
          {patient &&
          <UserMenu
            role="patient"
            compact
            profileOverride={{
              name: profile.name,
              email: profile.email,
              initials: initialsOf(profile.name),
              label: 'Patient',
              workspace: `Patient ID ${formatPatientId(patient.id)}`
            }}
            onProfile={() => navigate('/app/profile')}
            onLogout={() => {
              signOut();
              navigate('/');
            }} />

          }
        </div>
      </div>
    </header>);

}