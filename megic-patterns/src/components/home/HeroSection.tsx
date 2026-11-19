import React from 'react';
import { ClockIcon } from 'lucide-react';
import { heroImage, publicDoctors } from '../../data/publicDoctors';
import { HeroSearch } from './HeroSearch';

export function HeroSection() {
  const soonest = publicDoctors[1];
  return (
    <section className="bg-white pb-16 pt-10 lg:pb-20 lg:pt-16" aria-labelledby="hero-title">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid items-center gap-10 lg:grid-cols-[1.05fr_0.95fr] lg:gap-14">
          <div>
            <h1 id="hero-title" className="text-4xl font-semibold leading-[1.1] tracking-tight text-ink-900 sm:text-5xl">
              See a trusted doctor this week, in clinic or online.
            </h1>
            <p className="mt-5 max-w-xl text-lg leading-relaxed text-ink-600">
              Browse specialists across MediLink Riverside, Northgate and Harbour Point, pick a time that suits you, and get instant confirmation by SMS.
            </p>
            <dl className="mt-8 flex flex-wrap gap-x-10 gap-y-4">
              {[
              ['42', 'doctors'],
              ['13', 'services'],
              ['3', 'clinics']].
              map(([value, label]) =>
              <div key={label}>
                  <dt className="sr-only">{label}</dt>
                  <dd>
                    <span className="text-2xl font-semibold tabular-nums text-ink-900">{value}</span>{' '}
                    <span className="text-sm text-ink-600">{label}</span>
                  </dd>
                </div>
              )}
            </dl>
          </div>
          <div className="relative hidden lg:block">
            <img src={heroImage} alt="A MediLink doctor in conversation with a patient" className="aspect-[4/3] w-full rounded-card object-cover" />
            <div className="absolute -bottom-6 left-6 flex items-center gap-3 rounded-card border border-line bg-white p-3 pr-5 shadow-pop">
              <img src={soonest.photo} alt="" className="h-11 w-11 rounded-full object-cover object-top" />
              <div>
                <p className="text-sm font-semibold text-ink-900">{soonest.name}</p>
                <p className="flex items-center gap-1.5 text-xs text-ink-600">
                  <ClockIcon className="h-3.5 w-3.5 text-primary-600" aria-hidden />
                  Next available today, {soonest.nextSlots[0].time}
                </p>
              </div>
            </div>
          </div>
        </div>
        <div className="mt-10 lg:mt-14">
          <HeroSearch />
        </div>
      </div>
    </section>);

}