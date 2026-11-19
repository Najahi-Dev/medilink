import React from 'react';
import { BuildingIcon, MapPinIcon, StarIcon, VideoIcon } from 'lucide-react';
import { doctorProfiles } from '../../data/doctorProfiles';
import type { PublicDoctor } from '../../types/medilink';
import { LinkButton } from '../ui/LinkButton';

export function DoctorResultCard({ doctor }: {doctor: PublicDoctor;}) {
  const detail = doctorProfiles[doctor.id];
  const slot = doctor.nextSlots[0];
  return (
    <article className="flex flex-col gap-4 rounded-card border border-line bg-white p-4 shadow-card sm:flex-row sm:items-stretch sm:p-5">
      <div className="flex min-w-0 flex-1 gap-4">
        <img src={doctor.photo} alt={`Portrait of ${doctor.name}`} className="h-20 w-20 shrink-0 rounded-lg bg-canvas object-cover object-top sm:h-24 sm:w-24" />
        <div className="min-w-0">
          <h3 className="text-base font-semibold text-ink-900">{doctor.name}</h3>
          <p className="text-sm font-medium text-primary-700">{doctor.specialization}</p>
          <p className="mt-1 flex items-center gap-1.5 text-sm text-ink-600">
            <MapPinIcon className="h-3.5 w-3.5 shrink-0 text-ink-400" aria-hidden />
            <span className="truncate">{doctor.branch}</span>
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            {doctor.consultTypes.map((t) =>
            <span key={t} className="inline-flex items-center gap-1 rounded-full border border-line bg-canvas px-2 py-0.5 text-xs font-medium text-ink-700">
                {t === 'online' ? <VideoIcon className="h-3 w-3" aria-hidden /> : <BuildingIcon className="h-3 w-3" aria-hidden />}
                {t === 'online' ? 'Online' : 'In-person'}
              </span>
            )}
            {detail &&
            <span className="inline-flex items-center gap-1 text-xs font-medium text-ink-700">
                <StarIcon className="h-3.5 w-3.5 fill-pending-dot text-pending-dot" aria-hidden />
                {detail.rating} <span className="text-ink-500">({detail.reviews})</span>
              </span>
            }
          </div>
        </div>
      </div>
      <div className="flex flex-col border-t border-line pt-4 sm:w-60 sm:border-l sm:border-t-0 sm:pl-5 sm:pt-0">
        <p className="text-xs font-medium text-ink-500">Next available</p>
        <p className="text-sm font-semibold text-ink-900">
          {slot.label} · <span className="tabular-nums">{slot.time}</span>
        </p>
        <p className="text-xs text-ink-500">From {detail?.fees.online ?? detail?.fees.inPerson ?? doctor.fee}</p>
        <div className="mt-auto grid grid-cols-2 gap-2 pt-3">
          <LinkButton to={`/app/doctors/${doctor.id}`} variant="outline">
            View profile
          </LinkButton>
          <LinkButton to={`/app/book?doctor=${doctor.id}&date=${slot.date}&time=${slot.time}`}>Book</LinkButton>
        </div>
      </div>
    </article>);

}