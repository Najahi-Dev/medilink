export const patientTabPaths: Record<string, string> = {
  Home: '/app',
  Search: '/app/search',
  Appointments: '/app/appointments',
  Chat: '/app/chat',
  Profile: '/app/profile'
};

export function activePatientTab(pathname: string) {
  if (pathname.startsWith('/app/search') || pathname.startsWith('/app/doctors')) return 'Search';
  if (pathname.startsWith('/app/appointments') || pathname.startsWith('/app/book')) return 'Appointments';
  if (pathname.startsWith('/app/chat')) return 'Chat';
  if (pathname.startsWith('/app/profile')) return 'Profile';
  return 'Home';
}