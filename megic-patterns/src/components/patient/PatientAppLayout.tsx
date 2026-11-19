import React from 'react';
import { Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { usePatientData } from '../../contexts/PatientDataContext';
import { cn } from '../../utils/cn';
import { activePatientTab, patientTabPaths } from '../../utils/patientTabs';
import { BottomTabBar } from '../shell/BottomTabBar';
import { PatientTopBar } from './PatientTopBar';

export function PatientAppLayout() {
  const { patient } = useAuth();
  const { conversations } = usePatientData();
  const { pathname } = useLocation();
  const navigate = useNavigate();

  if (!patient) return <Navigate to="/login" replace />;

  const tab = activePatientTab(pathname);
  const isChat = pathname.startsWith('/app/chat');
  const hideTabs = pathname.startsWith('/app/book') || pathname.startsWith('/app/complete-profile') || /^\/app\/chat\/.+/.test(pathname) || pathname.endsWith('/reschedule');
  const chatUnread = conversations.reduce((sum, c) => sum + c.unread, 0);

  return (
    <div className="flex min-h-screen w-full flex-col bg-canvas">
      <PatientTopBar activeTab={tab} chatUnread={chatUnread} />
      <main className={cn('flex-1', isChat ? 'pb-0' : hideTabs ? 'pb-32 md:pb-12' : 'pb-24 md:pb-12')}>
        <Outlet />
      </main>
      {!hideTabs &&
      <div className="fixed inset-x-0 bottom-0 z-30 md:hidden">
          <BottomTabBar active={tab} onChange={(label) => navigate(patientTabPaths[label])} badges={{ Chat: chatUnread }} />
        </div>
      }
    </div>);

}