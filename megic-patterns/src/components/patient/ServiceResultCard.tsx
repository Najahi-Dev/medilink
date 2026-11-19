import React from 'react';
import { Building2Icon } from 'lucide-react';
import type { ServiceItem } from '../../types/medilink';
import { Button } from '../ui/Button';
import { LinkButton } from '../ui/LinkButton';

export function ServiceResultCard({ service, onFindDoctors }: {service: ServiceItem;onFindDoctors: () => void;}) {
  const Icon = service.icon;
  return (
    <article className="flex h-full flex-col rounded-card border border-line bg-white p-4 shadow-card sm:p-5">
      <div className="flex items-start gap-3">
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-lg bg-primary-50 text-primary-600" aria-hidden>
          <Icon className="h-5 w-5" />
        </span>
        <div className="min-w-0">
          <h3 className="text-base font-semibold text-ink-900">{service.name}</h3>
          <p className="text-xs font-medium text-ink-500">
            {service.category} · {service.specialization}
          </p>
        </div>
      </div>
      <p className="mt-3 text-sm leading-relaxed text-ink-600">{service.description}</p>
      <div className="mt-auto pt-4">
        <div className="flex items-center justify-between border-t border-line pt-3 text-sm">
          <span className="flex items-center gap-1.5 text-ink-700">
            <Building2Icon className="h-4 w-4 text-ink-400" aria-hidden />
            {service.clinics === 3 ? 'All 3 clinics' : `${service.clinics} of 3 clinics`}
          </span>
          <span className="font-semibold text-ink-900">{service.price}</span>
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <Button variant="outline" onClick={onFindDoctors}>
            Find doctors
          </Button>
          <LinkButton to={`/app/book?specialization=${encodeURIComponent(service.specialization)}`}>Book</LinkButton>
        </div>
      </div>
    </article>);

}