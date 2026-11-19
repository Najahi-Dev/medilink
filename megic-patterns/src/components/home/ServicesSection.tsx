import React, { useMemo, useState } from 'react';
import { SearchIcon, SearchXIcon } from 'lucide-react';
import { serviceCategories, servicesCatalog } from '../../data/services';
import { useBookingGate } from '../../hooks/useBookingGate';
import type { ServiceCategory } from '../../types/medilink';
import { cn } from '../../utils/cn';
import { Button } from '../ui/Button';
import { EmptyState } from '../ui/EmptyState';
import { Input } from '../ui/Input';
import { ServiceCard } from './ServiceCard';

export function ServicesSection({ onViewDoctors }: {onViewDoctors: (specialization: string) => void;}) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<'All' | ServiceCategory>('All');
  const startBooking = useBookingGate();

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return servicesCatalog.filter(
      (s) => (category === 'All' || s.category === category) && (!q || `${s.name} ${s.description} ${s.specialization}`.toLowerCase().includes(q))
    );
  }, [query, category]);

  const chips: ('All' | ServiceCategory)[] = ['All', ...serviceCategories];
  const countFor = (c: 'All' | ServiceCategory) => c === 'All' ? servicesCatalog.length : servicesCatalog.filter((s) => s.category === c).length;

  return (
    <section id="services" className="scroll-mt-16 bg-canvas py-16 lg:py-24" aria-labelledby="services-title">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
          <div className="max-w-2xl">
            <h2 id="services-title" className="text-3xl font-semibold tracking-tight text-ink-900">
              Our services
            </h2>
            <p className="mt-2 text-base text-ink-600">Every service offered across our three clinics. Browse freely; you'll only sign in when you book.</p>
          </div>
          <div className="w-full md:w-80">
            <Input aria-label="Search services" placeholder="Search services, e.g. skin, ECG" leftIcon={<SearchIcon />} value={query} onChange={(e) => setQuery(e.target.value)} />
          </div>
        </div>

        <div className="scrollbar-none -mx-4 mt-6 overflow-x-auto px-4 sm:mx-0 sm:px-0" role="group" aria-label="Filter by category">
          <div className="flex gap-2">
            {chips.map((c) => {
              const active = category === c;
              return (
                <button
                  key={c}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setCategory(c)}
                  className={cn(
                    'flex h-10 shrink-0 items-center gap-2 whitespace-nowrap rounded-full border px-4 text-sm font-medium transition-colors duration-150',
                    active ? 'border-primary-600 bg-primary-600 text-white' : 'border-line-strong bg-white text-ink-700 hover:border-ink-300'
                  )}>
                  
                  {c === 'All' ? 'All services' : c}
                  <span className={cn('text-xs tabular-nums', active ? 'text-primary-100' : 'text-ink-500')}>{countFor(c)}</span>
                </button>);

            })}
          </div>
        </div>

        {filtered.length === 0 ?
        <div className="mt-8 rounded-card border border-line bg-white shadow-card">
            <EmptyState
            icon={SearchXIcon}
            title="No services match your search"
            description={`Nothing found for "${query}"${category !== 'All' ? ` in ${category}` : ''}. Try a broader term or another category.`}
            action={
            <Button
              variant="outline"
              onClick={() => {
                setQuery('');
                setCategory('All');
              }}>
              
                  Clear filters
                </Button>
            } />
          
          </div> :

        <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {filtered.map((s) =>
          <ServiceCard
            key={s.id}
            service={s}
            onViewDoctors={() => onViewDoctors(s.specialization)}
            onBook={() => startBooking({ serviceId: s.id, specialization: s.specialization, consultType: 'in-person' })} />

          )}
          </div>
        }
      </div>
    </section>);

}