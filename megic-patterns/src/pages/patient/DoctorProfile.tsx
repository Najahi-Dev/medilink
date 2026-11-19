import React, { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { format, parseISO } from 'date-fns';
import { BriefcaseIcon, CalendarCheckIcon, GraduationCapIcon, LanguagesIcon, MapPinIcon, PhoneIcon, SearchXIcon, StarIcon } from 'lucide-react';
import { ConsultTypeToggle } from '../../components/booking/ConsultTypeToggle';
import { DateStrip } from '../../components/patient/DateStrip';
import { PageContainer } from '../../components/patient/PageContainer';
import { PageHeader } from '../../components/patient/PageHeader';
import { Button } from '../../components/ui/Button';
import { EmptyState } from '../../components/ui/EmptyState';
import { LinkButton } from '../../components/ui/LinkButton';
import { SlotLegend } from '../../components/ui/SlotLegend';
import { TimeSlotGrid } from '../../components/ui/TimeSlotGrid';
import { branchDetails } from '../../data/branchDetails';
import { doctorProfiles } from '../../data/doctorProfiles';
import { publicDoctors } from '../../data/publicDoctors';
import { usePatientData } from '../../contexts/PatientDataContext';
import type { ConsultType } from '../../types/medilink';
import { getSlotsForDate } from '../../utils/schedule';

export function DoctorProfile() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { profile } = usePatientData();
  const doctor = publicDoctors.find((d) => d.id === id);
  const detail = id ? doctorProfiles[id] : undefined;
  const [date, setDate] = useState<Date>(doctor ? parseISO(doctor.nextSlots[0].date) : new Date());
  const [time, setTime] = useState<string | null>(null);
  const [consult, setConsult] = useState<ConsultType>(doctor?.consultTypes.includes(profile.consultType) ? profile.consultType : 'in-person');
  const groups = useMemo(() => getSlotsForDate(date), [date]);

  if (!doctor || !detail) {
    return (
      <PageContainer width="narrow">
        <div className="rounded-card border border-line bg-white shadow-card">
          <EmptyState icon={SearchXIcon} title="Doctor not found" description="This profile may have moved. Search to find another doctor." action={<LinkButton to="/app/search">Search doctors</LinkButton>} />
        </div>
      </PageContainer>);

  }

  const branch = branchDetails.find((b) => b.id === doctor.branchId)!;
  const fee = consult === 'online' ? detail.fees.online ?? detail.fees.inPerson : detail.fees.inPerson;
  const bbox = `${branch.lng - 0.01},${branch.lat - 0.006},${branch.lng + 0.01},${branch.lat + 0.006}`;
  const card = 'rounded-card border border-line bg-white p-5 shadow-card sm:p-6';
  const book = () => time && navigate(`/app/book?doctor=${doctor.id}&date=${format(date, 'yyyy-MM-dd')}&time=${time}&type=${consult}`);

  return (
    <PageContainer className="pb-28 md:pb-8">
      <PageHeader title={doctor.name} backTo="/app/search" backLabel="Search" />
      <div className="grid items-start gap-6 lg:grid-cols-[1fr_400px]">
        <div className="space-y-6">
          <section className={card} aria-label="Doctor overview">
            <div className="flex flex-col gap-5 sm:flex-row">
              <img src={doctor.photo} alt={`Portrait of ${doctor.name}`} className="aspect-square w-full max-w-[160px] rounded-card bg-canvas object-cover object-top" />
              <div className="min-w-0 flex-1">
                <p className="text-base font-semibold text-primary-700">{doctor.specialization}</p>
                <p className="mt-1 flex items-center gap-1.5 text-sm text-ink-700">
                  <StarIcon className="h-4 w-4 fill-pending-dot text-pending-dot" aria-hidden />
                  <span className="font-semibold">{detail.rating}</span> <span className="text-ink-500">· {detail.reviews} patient reviews</span>
                </p>
                <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
                  <div className="flex items-start gap-2.5">
                    <BriefcaseIcon className="mt-0.5 h-4 w-4 shrink-0 text-ink-400" aria-hidden />
                    <div>
                      <dt className="text-ink-500">Experience</dt>
                      <dd className="font-medium text-ink-900">{doctor.experience.replace(' experience', '')}</dd>
                    </div>
                  </div>
                  <div className="flex items-start gap-2.5">
                    <LanguagesIcon className="mt-0.5 h-4 w-4 shrink-0 text-ink-400" aria-hidden />
                    <div>
                      <dt className="text-ink-500">Languages</dt>
                      <dd className="font-medium text-ink-900">{detail.languages.join(', ')}</dd>
                    </div>
                  </div>
                </dl>
                <div className="mt-4 flex flex-wrap gap-2">
                  <span className="rounded-lg border border-line bg-canvas px-3 py-1.5 text-sm">
                    In-person <span className="font-semibold text-ink-900">{detail.fees.inPerson}</span>
                  </span>
                  {detail.fees.online &&
                  <span className="rounded-lg border border-line bg-canvas px-3 py-1.5 text-sm">
                      Online <span className="font-semibold text-ink-900">{detail.fees.online}</span>
                    </span>
                  }
                </div>
              </div>
            </div>
            <p className="mt-5 border-t border-line pt-5 text-sm leading-relaxed text-ink-700">{detail.bio}</p>
          </section>

          <section className={card} aria-labelledby="qual-title">
            <h2 id="qual-title" className="flex items-center gap-2 text-base font-semibold text-ink-900">
              <GraduationCapIcon className="h-5 w-5 text-primary-600" aria-hidden />
              Qualifications
            </h2>
            <ul className="mt-3 space-y-2">
              {detail.qualifications.map((q) =>
              <li key={q} className="flex gap-2.5 text-sm text-ink-700">
                  <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-primary-500" aria-hidden />
                  {q}
                </li>
              )}
            </ul>
          </section>

          <section className={card} aria-labelledby="clinic-title">
            <h2 id="clinic-title" className="text-base font-semibold text-ink-900">
              Clinic
            </h2>
            <p className="mt-2 text-sm font-semibold text-ink-900">{branch.name}</p>
            <p className="mt-1 flex items-start gap-2 text-sm text-ink-700">
              <MapPinIcon className="mt-0.5 h-4 w-4 shrink-0 text-primary-600" aria-hidden />
              {branch.address}
            </p>
            <a href={`tel:${branch.phone.replace(/\s/g, '')}`} className="mt-1 flex items-center gap-2 text-sm font-medium text-ink-900 hover:text-primary-700">
              <PhoneIcon className="h-4 w-4 text-primary-600" aria-hidden />
              {branch.phone}
            </a>
            <iframe
              title={`Map showing ${branch.name}`}
              src={`https://www.openstreetmap.org/export/embed.html?bbox=${bbox}&layer=mapnik&marker=${branch.lat},${branch.lng}`}
              className="mt-4 h-56 w-full rounded-lg border border-line"
              loading="lazy" />
            
          </section>
        </div>

        <aside className={`${card} lg:sticky lg:top-24`} aria-labelledby="book-title">
          <h2 id="book-title" className="text-base font-semibold text-ink-900">
            Book a slot
          </h2>
          <div className="mt-4 space-y-5">
            <ConsultTypeToggle value={consult} onChange={setConsult} available={doctor.consultTypes} />
            <DateStrip
              selected={date}
              onSelect={(d) => {
                setDate(d);
                setTime(null);
              }} />
            
            <div>
              <p className="mb-3 text-sm font-semibold text-ink-900">{format(date, 'EEEE, d MMMM')}</p>
              <TimeSlotGrid groups={groups} selected={time} onSelect={setTime} />
            </div>
            <SlotLegend />
          </div>
          <div className="fixed inset-x-0 bottom-[60px] z-20 border-t border-line bg-white px-4 py-3 md:static md:mt-6 md:border-0 md:p-0">
            <div className="flex items-center gap-3">
              <div className="min-w-0 flex-1 text-sm md:hidden">
                <p className="font-semibold text-ink-900">{time ? `${format(date, 'EEE d MMM')} · ${time}` : 'Pick a time'}</p>
                <p className="text-ink-500">{fee}</p>
              </div>
              <Button size="lg" className="md:w-full" disabled={!time} onClick={book} leftIcon={<CalendarCheckIcon />}>
                Book this slot
              </Button>
            </div>
            <p className="mt-2 hidden text-center text-xs text-ink-500 md:block">
              {fee} · {consult === 'online' ? 'Online video consultation' : branch.name}
            </p>
          </div>
        </aside>
      </div>
    </PageContainer>);

}