import React from 'react';
import { Building2Icon } from 'lucide-react';
import type { ServiceItem } from '../../types/medilink';
import { Button } from '../ui/Button';

interface ServiceCardProps {
  service: ServiceItem;
  onViewDoctors: () => void;
  onBook: () => void;
}

export function ServiceCard({ service, onViewDoctors, onBook }: ServiceCardProps) {
  const Icon = service.icon;
  return (
    <article className="flex h-full flex-col rounded-card border border-line bg-white p-5 shadow-card">
      <div className="flex items-start justify-between gap-3">
        <span className="grid h-11 w-11 place-items-center rounded-lg bg-primary-50 text-primary-600" aria-hidden>
          <Icon className="h-5 w-5" />
        </span>
        <span className="text-xs font-medium text-ink-500">{service.category}</span>
      </div>
      <h3 className="mt-4 text-base font-semibold text-ink-900">{service.name}</h3>
      <p className="mt-1.5 text-sm leading-relaxed text-ink-600">{service.description}</p>
      <div className="mt-auto pt-5">
        <div className="flex items-center justify-between border-t border-line pt-4 text-sm">
          <span className="flex items-center gap-1.5 text-ink-700">
            <Building2Icon className="h-4 w-4 text-ink-400" aria-hidden />
            {service.clinics === 3 ? 'All 3 clinics' : `${service.clinics} of 3 clinics`}
          </span>
          <span className="font-semibold text-ink-900">{service.price}</span>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-2">
          <Button variant="outline" onClick={onViewDoctors} aria-label={`View doctors for ${service.name}`}>
            View doctors
          </Button>
          <Button onClick={onBook} aria-label={`Book ${service.name}`}>
            Book now
          </Button>
        </div>
      </div>
    </article>);

}