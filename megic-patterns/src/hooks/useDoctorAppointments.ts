import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { format, parseISO } from 'date-fns';
import { TODAY } from '../data/clinic';
import { doctorPatients } from '../data/doctorPortal';
import { useDoctorData } from '../contexts/DoctorDataContext';
import { sortByDateTime } from '../utils/doctorSchedule';

export type AppointmentsView = 'list' | 'calendar';
export type CalendarMode = 'day' | 'week';

const PAGE_SIZE = 8;

export function useDoctorAppointments() {
  const { appointments } = useDoctorData();
  const [params] = useSearchParams();

  const [view, setView] = useState<AppointmentsView>(params.get('view') === 'calendar' ? 'calendar' : 'list');
  const [mode, setMode] = useState<CalendarMode>(params.get('mode') === 'day' ? 'day' : 'week');
  const [anchor, setAnchor] = useState<Date>(params.get('date') ? parseISO(params.get('date') as string) : TODAY);
  const [from, setFrom] = useState<Date | null>(params.get('from') ? parseISO(params.get('from') as string) : TODAY);
  const [to, setTo] = useState<Date | null>(params.get('to') ? parseISO(params.get('to') as string) : null);
  const [status, setStatus] = useState('all');
  const [type, setType] = useState('all');
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);

  useEffect(() => setPage(1), [from, to, status, type, query]);

  const matchesBase = useMemo(() => {
    const q = query.trim().toLowerCase();
    return appointments.filter((a) => {
      const p = doctorPatients[a.patientId];
      return (
        (status === 'all' || a.status === status) && (
        type === 'all' || a.type === type) && (
        !q || `${p?.name} ${p?.id} ${a.id} ${a.reason}`.toLowerCase().includes(q)));

    });
  }, [appointments, status, type, query]);

  const listRows = useMemo(() => {
    const f = from ? format(from, 'yyyy-MM-dd') : null;
    const t = to ? format(to, 'yyyy-MM-dd') : null;
    return matchesBase.filter((a) => (!f || a.date >= f) && (!t || a.date <= t)).sort(sortByDateTime);
  }, [matchesBase, from, to]);

  const pageCount = Math.max(1, Math.ceil(listRows.length / PAGE_SIZE));
  const pageRows = listRows.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const activeFilters = [status !== 'all', type !== 'all', query.trim() !== '', Boolean(to), from ? format(from, 'yyyy-MM-dd') !== format(TODAY, 'yyyy-MM-dd') : true].filter(Boolean).length;

  return {
    view,
    setView,
    mode,
    setMode,
    anchor,
    setAnchor,
    from,
    setFrom,
    to,
    setTo,
    status,
    setStatus,
    type,
    setType,
    query,
    setQuery,
    page,
    setPage,
    pageCount,
    pageSize: PAGE_SIZE,
    listRows,
    pageRows,
    calendarRows: matchesBase,
    activeFilters,
    reset: () => {
      setFrom(TODAY);
      setTo(null);
      setStatus('all');
      setType('all');
      setQuery('');
    }
  };
}

export type DoctorAppointmentsState = ReturnType<typeof useDoctorAppointments>;