import { useMemo, useState } from 'react';
import type { Appointment, AppointmentStatus } from '../types/medilink';

type StatusFilter = 'all' | AppointmentStatus;

export function useAppointmentsTable(data: Appointment[], pageSize = 5) {
  const [query, setQueryState] = useState('');
  const [status, setStatusState] = useState<StatusFilter>('all');
  const [branch, setBranchState] = useState('all');
  const [page, setPage] = useState(1);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return data.filter((a) => {
      const matchesQuery =
      !q || [a.patient, a.doctor, a.service, a.id, a.patientId].some((v) => v.toLowerCase().includes(q));
      const matchesStatus = status === 'all' || a.status === status;
      const matchesBranch = branch === 'all' || a.branch === branch;
      return matchesQuery && matchesStatus && matchesBranch;
    });
  }, [data, query, status, branch]);

  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize));
  const currentPage = Math.min(page, pageCount);
  const rows = filtered.slice((currentPage - 1) * pageSize, currentPage * pageSize);
  const hasFilters = query.trim() !== '' || status !== 'all' || branch !== 'all';

  return {
    query,
    status,
    branch,
    rows,
    total: filtered.length,
    page: currentPage,
    pageCount,
    pageSize,
    hasFilters,
    setPage,
    setQuery: (v: string) => {
      setQueryState(v);
      setPage(1);
    },
    setStatus: (v: string) => {
      setStatusState(v as StatusFilter);
      setPage(1);
    },
    setBranch: (v: string) => {
      setBranchState(v);
      setPage(1);
    },
    reset: () => {
      setQueryState('');
      setStatusState('all');
      setBranchState('all');
      setPage(1);
    }
  };
}