import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import type { BookingIntent } from '../types/medilink';

export function useBookingGate() {
  const { patient, setIntent } = useAuth();
  const navigate = useNavigate();

  return (intent: BookingIntent) => {
    setIntent(intent);
    navigate(patient ? '/app/book' : '/login', { state: { fromBooking: true } });
  };
}