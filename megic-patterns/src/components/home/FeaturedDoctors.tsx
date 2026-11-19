import React from 'react';
import { SearchXIcon, XIcon } from 'lucide-react';
import { publicDoctors } from '../../data/publicDoctors';
import { useBookingGate } from '../../hooks/useBookingGate';
import { Button } from '../ui/Button';
import { EmptyState } from '../ui/EmptyState';
import { DoctorCard } from './DoctorCard';

interface FeaturedDoctorsProps {
  filter: string | null;
  onClearFilter: () => void;
  onShowClinics: () => void;
}

export function FeaturedDoctors({ filter, onClearFilter, onShowClinics }: FeaturedDoctorsProps) {
  const startBooking = useBookingGate();
  const doctors = filter ? publicDoctors.filter((d) => d.specialization === filter) : publicDoctors;

  return (
    <section id="doctors" className="scroll-mt-16 bg-canvas py-16 lg:py-24" aria-labelledby="doctors-title">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div>
            <h2 id="doctors-title" className="text-3xl font-semibold tracking-tight text-ink-900">
              Featured doctors
            </h2>
            <p className="mt-2 text-base text-ink-600">Pick a time to book. You'll sign in to confirm, then come straight back to your slot.</p>
          </div>
          {filter &&
          <span className="inline-flex h-10 items-center gap-2 self-start rounded-full border border-primary-200 bg-primary-50 pl-4 pr-1.5 text-sm font-medium text-primary-800 md:self-auto">
              Showing {filter}
              <button type="button" onClick={onClearFilter} aria-label="Clear doctor filter" className="grid h-7 w-7 place-items-center rounded-full hover:bg-primary-100">
                <XIcon className="h-4 w-4" />
              </button>
            </span>
          }
        </div>

        {doctors.length === 0 ?
        <div className="mt-8 rounded-card border border-line bg-white shadow-card">
            <EmptyState
            icon={SearchXIcon}
            title={`No featured ${filter} doctors right now`}
            description="Our clinics can still book you in with a visiting specialist. Call your nearest branch."
            action={
            <>
                  <Button onClick={onShowClinics}>See clinic phone numbers</Button>
                  <Button variant="outline" onClick={onClearFilter}>
                    Show all doctors
                  </Button>
                </>
            } />
          
          </div> :

        <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
            {doctors.map((d) =>
          <DoctorCard
            key={d.id}
            doctor={d}
            onPickSlot={(slot) =>
            startBooking({ doctorId: d.id, specialization: d.specialization, branchId: d.branchId, date: slot.date, time: slot.time, consultType: 'in-person' })
            } />

          )}
          </div>
        }
      </div>
    </section>);

}