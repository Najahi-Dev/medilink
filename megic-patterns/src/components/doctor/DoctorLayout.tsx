import React, { useEffect, useState } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { MenuIcon } from 'lucide-react';
import { useDoctorData } from '../../contexts/DoctorDataContext';
import { EASE_OUT } from '../../utils/motion';
import { TODAY_KEY } from '../../utils/doctorSchedule';
import { NotificationBell } from '../shell/NotificationBell';
import { Sidebar } from '../shell/Sidebar';
import { UserMenu } from '../shell/UserMenu';

const paths: Record<string, string> = {
  Dashboard: '/doctor',
  Appointments: '/doctor/appointments',
  Availability: '/doctor/availability',
  Notifications: '/doctor/notifications',
  Profile: '/doctor/profile'
};

function activeFor(pathname: string) {
  if (pathname.startsWith('/doctor/appointments')) return 'Appointments';
  if (pathname.startsWith('/doctor/availability')) return 'Availability';
  if (pathname.startsWith('/doctor/notifications')) return 'Notifications';
  if (pathname.startsWith('/doctor/profile')) return 'Profile';
  return 'Dashboard';
}

export function DoctorLayout() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { appointments, notifications, markNotificationRead, markAllNotificationsRead, account } = useDoctorData();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const active = activeFor(pathname);

  useEffect(() => {
    setDrawerOpen(false);
    document.getElementById('doctor-main')?.scrollTo({ top: 0 });
  }, [pathname]);

  const pending = appointments.filter((a) => a.status === 'pending' && a.date >= TODAY_KEY).length;
  const unread = notifications.filter((n) => n.unread).length;
  const badges = { Appointments: pending, Notifications: unread };
  const go = (label: string) => navigate(paths[label]);

  return (
    <div className="flex h-screen w-full overflow-hidden bg-canvas">
      <Sidebar role="doctor" activeItem={active} onNavigate={go} badges={badges} workspace="MediLink Riverside" className="hidden lg:flex" />

      <AnimatePresence>
        {drawerOpen &&
        <>
            <motion.div
            key="overlay"
            className="fixed inset-0 z-40 bg-ink-900/40 lg:hidden"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={() => setDrawerOpen(false)}
            aria-hidden />
          
            <motion.div
            key="drawer"
            className="fixed inset-y-0 left-0 z-50 lg:hidden"
            initial={{ x: '-100%' }}
            animate={{ x: 0 }}
            exit={{ x: '-100%' }}
            transition={{ duration: 0.26, ease: EASE_OUT }}>
            
              <Sidebar role="doctor" activeItem={active} onNavigate={go} badges={badges} workspace="MediLink Riverside" onClose={() => setDrawerOpen(false)} className="shadow-pop" />
            </motion.div>
          </>
        }
      </AnimatePresence>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-16 shrink-0 items-center gap-2 border-b border-line bg-white px-3 sm:px-6">
          <button
            type="button"
            aria-label="Open navigation menu"
            onClick={() => setDrawerOpen(true)}
            className="grid h-11 w-11 shrink-0 place-items-center rounded-lg text-ink-700 transition-colors duration-150 hover:bg-canvas lg:hidden">
            
            <MenuIcon className="h-5 w-5" />
          </button>
          <p className="min-w-0 truncate text-base font-semibold text-ink-900">{active}</p>
          <div className="ml-auto flex items-center gap-1 sm:gap-2">
            <NotificationBell
              items={notifications}
              onRead={(n) => {
                markNotificationRead(n.id);
                if (n.link) navigate(n.link);
              }}
              onMarkAll={markAllNotificationsRead}
              onViewAll={() => navigate('/doctor/notifications')} />
            
            <span className="mx-1 hidden h-6 w-px bg-line sm:block" aria-hidden />
            <UserMenu
              role="doctor"
              profileOverride={{ name: account.name, email: account.email, initials: account.initials, label: 'Doctor', workspace: 'MediLink Riverside' }}
              onProfile={() => navigate('/doctor/profile')}
              onLogout={() => navigate('/staff/login')} />
            
          </div>
        </header>
        <main className="flex-1 overflow-y-auto" id="doctor-main">
          <Outlet />
        </main>
      </div>
    </div>);

}