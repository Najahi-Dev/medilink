import React from 'react';
import { ClockIcon, MailIcon, MapPinIcon, NavigationIcon, PhoneIcon } from 'lucide-react';
import { branchDetails } from '../../data/branchDetails';
import { cn } from '../../utils/cn';

export function ClinicBranches() {
  return (
    <section id="clinics" className="scroll-mt-16 bg-white py-16 lg:py-24" aria-labelledby="clinics-title">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <h2 id="clinics-title" className="text-3xl font-semibold tracking-tight text-ink-900">
          Our clinics
        </h2>
        <p className="mt-2 text-base text-ink-600">Walk-ins welcome during opening hours. Booked patients are always seen first.</p>
        <div className="mt-10 grid gap-5 md:grid-cols-3">
          {branchDetails.map((b) =>
          <article key={b.id} className="flex h-full flex-col rounded-card border border-line bg-white p-6 shadow-card">
              <div className="flex items-start justify-between gap-3">
                <h3 className="text-lg font-semibold text-ink-900">{b.name}</h3>
                <span
                className={cn(
                  'inline-flex h-6 shrink-0 items-center gap-1.5 rounded-full px-2.5 text-xs font-semibold',
                  b.openNow ? 'bg-completed-bg text-completed-fg' : 'bg-noshow-bg text-noshow-fg'
                )}>
                
                  <span className={cn('h-1.5 w-1.5 rounded-full', b.openNow ? 'bg-completed-dot' : 'bg-noshow-dot')} aria-hidden />
                  {b.openNow ? 'Open now' : 'Closed now'}
                </span>
              </div>
              <ul className="mt-4 space-y-2.5 text-sm">
                <li className="flex gap-2.5 text-ink-700">
                  <MapPinIcon className="mt-0.5 h-4 w-4 shrink-0 text-primary-600" aria-hidden />
                  {b.address}
                </li>
                <li>
                  <a href={`tel:${b.phone.replace(/\s/g, '')}`} className="flex items-center gap-2.5 font-medium text-ink-900 hover:text-primary-700">
                    <PhoneIcon className="h-4 w-4 shrink-0 text-primary-600" aria-hidden />
                    {b.phone}
                  </a>
                </li>
                <li>
                  <a href={`mailto:${b.email}`} className="flex items-center gap-2.5 text-ink-700 hover:text-primary-700">
                    <MailIcon className="h-4 w-4 shrink-0 text-primary-600" aria-hidden />
                    {b.email}
                  </a>
                </li>
              </ul>
              <div className="mt-5 border-t border-line pt-4">
                <p className="mb-2 flex items-center gap-2 text-sm font-semibold text-ink-900">
                  <ClockIcon className="h-4 w-4 text-ink-500" aria-hidden />
                  Opening hours
                </p>
                <dl className="space-y-1.5 text-sm">
                  {b.hours.map((h) =>
                <div key={h.days} className="flex justify-between gap-4">
                      <dt className="text-ink-600">{h.days}</dt>
                      <dd className={cn('tabular-nums', h.time === 'Closed' ? 'text-ink-500' : 'font-medium text-ink-900')}>{h.time}</dd>
                    </div>
                )}
                </dl>
              </div>
              <div className="mt-auto pt-6">
                <a
                href={b.mapUrl}
                target="_blank"
                rel="noreferrer"
                className="flex h-11 items-center justify-center gap-2 rounded-lg border border-line-strong text-sm font-semibold text-ink-800 transition-colors duration-150 hover:bg-canvas">
                
                  <NavigationIcon className="h-4 w-4" aria-hidden />
                  Get directions to {b.shortName}
                </a>
              </div>
            </article>
          )}
        </div>
      </div>
    </section>);

}