import React from 'react';
import { BuildingIcon, MapPinIcon, VideoIcon } from 'lucide-react';
import type { DoctorSlot, PublicDoctor } from '../../types/medilink';

interface DoctorCardProps {
  doctor: PublicDoctor;
  onPickSlot: (slot: DoctorSlot) => void;
}

export function DoctorCard({ doctor, onPickSlot }: DoctorCardProps) {
  return (
    <article className="flex h-full flex-col overflow-hidden rounded-card border border-line bg-white shadow-card">
      <img src={doctor.photo} alt={`Portrait of ${doctor.name}`} loading="lazy" className="aspect-[4/3] w-full bg-canvas object-cover object-top" />
      <div className="flex flex-1 flex-col p-4">
        <h3 className="text-base font-semibold text-ink-900">{doctor.name}</h3>
        <p className="text-sm font-medium text-primary-700">{doctor.specialization}</p>
        <p className="mt-1.5 flex items-center gap-1.5 text-xs text-ink-500">
          <MapPinIcon className="h-3.5 w-3.5 shrink-0" aria-hidden />
          {doctor.branch.replace('MediLink ', '')} · {doctor.experience}
        </p>
        <ul className="mt-3 flex flex-wrap gap-1.5" aria-label="Consultation types">
          {doctor.consultTypes.map((t) =>
          <li key={t} className="inline-flex items-center gap-1 rounded-full border border-line bg-canvas px-2 py-0.5 text-xs font-medium text-ink-700">
              {t === 'online' ? <VideoIcon className="h-3 w-3" aria-hidden /> : <BuildingIcon className="h-3 w-3" aria-hidden />}
              {t === 'online' ? 'Online' : 'In-person'}
            </li>
          )}
        </ul>
        <div className="mt-auto pt-4">
          <p className="mb-2 text-xs font-medium text-ink-500">Next available</p>
          <div className="grid gap-2">
            {doctor.nextSlots.map((slot) =>
            <button
              key={`${slot.date}-${slot.time}`}
              type="button"
              onClick={() => onPickSlot(slot)}
              aria-label={`Book ${doctor.name}, ${slot.label} at ${slot.time}`}
              className="flex h-11 items-center justify-between rounded-lg border border-line-strong px-3 text-sm transition-[background-color,border-color,transform] duration-150 ease-out hover:border-primary-500 hover:bg-primary-50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary-500/25 active:scale-[0.98]">
              
                <span className="text-ink-700">{slot.label}</span>
                <span className="font-semibold tabular-nums text-primary-700">{slot.time}</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </article>);

}