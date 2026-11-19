import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { format } from 'date-fns';
import { publicDoctors } from '../data/publicDoctors';
import { servicesCatalog } from '../data/services';

export type Availability = '' | 'today' | 'next3' | 'week';

const availabilityLimit: Record<Exclude<Availability, ''>, string> = { today: '2026-11-09', next3: '2026-11-12', week: '2026-11-15' };

export function useDoctorSearch() {
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab') === 'services' ? 'services' : 'doctors';
  const [query, setQuery] = useState(params.get('q') ?? '');
  const [specialization, setSpecialization] = useState(params.get('specialization') ?? '');
  const [branchId, setBranchId] = useState('');
  const [date, setDate] = useState<Date | null>(null);
  const [availability, setAvailability] = useState<Availability>('');
  const [consult, setConsult] = useState('');

  const doctors = useMemo(() => {
    const q = query.trim().toLowerCase();
    const dateKey = date ? format(date, 'yyyy-MM-dd') : null;
    return publicDoctors.filter((d) => {
      const first = d.nextSlots[0].date;
      return (
        (!q || `${d.name} ${d.specialization} ${d.branch}`.toLowerCase().includes(q)) && (
        !specialization || d.specialization === specialization) && (
        !branchId || d.branchId === branchId) && (
        !consult || d.consultTypes.includes(consult as 'in-person' | 'online')) && (
        !availability || first <= availabilityLimit[availability]) && (
        !dateKey || first <= dateKey));

    });
  }, [query, specialization, branchId, consult, availability, date]);

  const services = useMemo(() => {
    const q = query.trim().toLowerCase();
    return servicesCatalog.filter(
      (s) => (!q || `${s.name} ${s.description} ${s.specialization}`.toLowerCase().includes(q)) && (!specialization || s.specialization === specialization)
    );
  }, [query, specialization]);

  const activeFilters = [specialization, branchId, date, availability, consult].filter(Boolean).length;

  return {
    tab,
    setTab: (t: string) => setParams((p) => {
      p.set('tab', t);
      return p;
    }),
    query,
    setQuery,
    specialization,
    setSpecialization,
    branchId,
    setBranchId,
    date,
    setDate,
    availability,
    setAvailability,
    consult,
    setConsult,
    doctors,
    services,
    activeFilters,
    clearFilters: () => {
      setSpecialization('');
      setBranchId('');
      setDate(null);
      setAvailability('');
      setConsult('');
    }
  };
}